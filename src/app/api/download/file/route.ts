import { NextResponse } from "next/server";
import { spawn } from "child_process";
import { Readable } from "stream";
import { validateMediaUrl } from "@/lib/media-url-validation";
import { auth, AuthError } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 120;

// Maximum download size (2 GB)
const MAX_DOWNLOAD_BYTES = 2 * 1024 * 1024 * 1024;

// Per-instance concurrency limit for analysis/download processes
// NOTE: This is per worker instance only, not a global limit across multiple
// server instances. A shared queue (e.g., Redis-based) would be needed for
// global coordination.
const activeProcesses = { count: 0 };
const MAX_CONCURRENT_PROCESSES = 3;

export async function GET(request: Request) {
  // Authentication guard
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    throw e;
  }

  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get("url");
  const formatId = searchParams.get("format_id");
  const name = searchParams.get("name") || "media";
  const ext = searchParams.get("ext") || "bin";

  if (!rawUrl || !formatId) {
    return NextResponse.json({ error: "Missing url or format_id parameter" }, { status: 400 });
  }

  // Validate URL and SSRF protections before spawning anything
  const validation = await validateMediaUrl(rawUrl);
  if (!validation.ok || !validation.url) {
    return NextResponse.json({ error: validation.reason || "URL not allowed" }, { status: 400 });
  }

  // Validate format_id: alphanumeric + limited punctuation (yt-dlp format IDs
  // can contain letters, digits, hyphens, underscores, and dots, e.g. "137", "hls-1080")
  if (!/^[A-Za-z0-9_.-]+$/.test(formatId)) {
    return NextResponse.json({ error: "Invalid format identifier" }, { status: 400 });
  }

  // Concurrency guard (per-instance)
  if (activeProcesses.count >= MAX_CONCURRENT_PROCESSES) {
    return NextResponse.json(
      { error: "Too many concurrent downloads. Please try again shortly." },
      { status: 429 }
    );
  }
  activeProcesses.count++;

  // Resolve safe filename
  const safeName = name.replace(/[^\w\s.-]/g, "_").trim() || "media";
  const safeExt = ext.replace(/[^a-zA-Z0-9]/g, "") || "bin";

  // Spawn yt-dlp via Python module (safe subprocess, no shell interpolation)
  const ytDlp = spawn(
    "python3",
    [
      "-m", "yt_dlp",
      "-f", formatId,
      "--max-filesize", String(MAX_DOWNLOAD_BYTES),
      "-o", "-",
      "--no-part",
      "--", // end-of-options separator before URL
      rawUrl,
    ],
    {
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 110 * 1000, // 110 seconds, under the 120s maxDuration
    }
  );

  const stdout = ytDlp.stdout;
  if (!stdout) {
    activeProcesses.count--;
    ytDlp.kill("SIGKILL");
    return NextResponse.json({ error: "Failed to start download process" }, { status: 500 });
  }

  // Track total bytes streamed for size enforcement
  let totalBytes = 0;

  // Collect stderr for diagnostics (redacted, not shown to client)
  let stderrBuffer = "";
  ytDlp.stderr?.on("data", (chunk: Buffer) => {
    stderrBuffer += chunk.toString();
  });

  // Handle client disconnect (abort signal)
  const abortHandler = () => {
    ytDlp.kill("SIGKILL");
    activeProcesses.count--;
  };
  request.signal.addEventListener("abort", abortHandler);

  // Cleanup on process exit
  ytDlp.on("close", (code) => {
    activeProcesses.count--;
    request.signal.removeEventListener("abort", abortHandler);
    if (code !== 0 && totalBytes === 0) {
      // Redact URL from any error output before logging
      const platform = validation.platform ?? "unknown";
      console.error(`[/api/download/file] platform=${platform} exit_code=${code}`);
      // Log only first 100 chars of stderr with URLs redacted
      const redactedStderr = stderrBuffer
        .replace(/https?:\/\/[^\s]+/g, "[REDACTED_URL]")
        .slice(0, 200);
      console.error(`[/api/download/file] stderr_summary=${redactedStderr}`);
    }
  });

  ytDlp.on("error", (err) => {
    activeProcesses.count--;
    console.error("[/api/download/file] spawn_error:", err.message);
  });

  // Enforce download size limit during streaming
  stdout.on("data", (chunk: Buffer) => {
    totalBytes += chunk.length;
    if (totalBytes > MAX_DOWNLOAD_BYTES) {
      ytDlp.kill("SIGKILL");
    }
  });

  // Build response headers
  const headers = new Headers();
  headers.set("Content-Type", "application/octet-stream");
  headers.set(
    "Content-Disposition",
    `attachment; filename="${safeName}.${safeExt}"`
  );
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");

  return new Response(Readable.toWeb(stdout) as unknown as ReadableStream<Uint8Array>, {
    headers,
    status: 200,
  });
}
