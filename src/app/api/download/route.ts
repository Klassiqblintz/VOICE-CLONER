import { NextRequest, NextResponse } from "next/server";
import { validateMediaUrl } from "@/lib/media-url-validation";
import { extractFormats } from "@/lib/yt-dlp-extractor";
import { auth, AuthError } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 60;

// Per-instance concurrency limit for analysis processes
// NOTE: This is per worker instance only, not a global limit across multiple
// server instances. A shared queue (e.g., Redis-based) would be needed for
// global coordination.
const activeProcesses = { count: 0 };
const MAX_CONCURRENT_PROCESSES = 3;

export async function POST(req: NextRequest) {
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

  // Concurrency guard (per-instance)
  if (activeProcesses.count >= MAX_CONCURRENT_PROCESSES) {
    return NextResponse.json(
      { error: "Too many concurrent analyses. Please try again shortly." },
      { status: 429 }
    );
  }
  activeProcesses.count++;

  let body: { url?: string } | null = null;
  try {
    body = await req.json();
  } catch {
    activeProcesses.count--;
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
  if (!rawUrl) {
    activeProcesses.count--;
    return NextResponse.json({ error: "Missing URL" }, { status: 400 });
  }
  if (rawUrl.length > 2048) {
    activeProcesses.count--;
    return NextResponse.json({ error: "URL too long" }, { status: 400 });
  }

  const validation = await validateMediaUrl(rawUrl);
  if (!validation.ok || !validation.url) {
    activeProcesses.count--;
    return NextResponse.json(
      { error: validation.reason || "URL validation failed" },
      { status: 400 }
    );
  }

  try {
    const result = await extractFormats(rawUrl, validation.platform!);
    if (!result.formats.length && !result.title) {
      activeProcesses.count--;
      return NextResponse.json(
        { error: "Could not extract media info. The post may be private, deleted, or unsupported by yt-dlp." },
        { status: 422 }
      );
    }
    return NextResponse.json({
      platform: validation.platform,
      url: rawUrl,
      ...result,
    });
  } catch (e) {
    const platform = validation.platform ?? "unknown";
    console.error(`[/api/download] platform=${platform} analyze_error`);
    return NextResponse.json({ error: "Failed to analyze media" }, { status: 500 });
  } finally {
    activeProcesses.count--;
  }
}
