import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  // Authentication guard
  try {
    await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    throw e;
  }

  const { searchParams } = new URL(request.url);
  const downloadUrl = searchParams.get("url");
  const name = searchParams.get("name") || "media";
  const ext = searchParams.get("ext") || "bin";

  if (!downloadUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  // Validate the download URL is HTTPS and from a known CDN domain
  let url: URL;
  try {
    url = new URL(downloadUrl);
  } catch {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  if (url.protocol !== "https:") {
    return NextResponse.json({ error: "Only HTTPS download URLs are allowed" }, { status: 400 });
  }

  // Reject private / loopback hosts (SSRF guard); public CDNs are allowed since
  // the provider returns signed media URLs on domains that change per request.
  const host = url.hostname.toLowerCase();
  const isPrivate =
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === "0.0.0.0" ||
    host.startsWith("[") ||
    /^\d+$/.test(host);
  if (isPrivate) {
    return NextResponse.json({ error: "Download URL not allowed" }, { status: 400 });
  }

  // Sanitize filename
  const safeName = name.replace(/[^\w\s.-]/g, "_").trim() || "media";
  const safeExt = ext.replace(/[^a-zA-Z0-9]/g, "") || "bin";

  try {
    // Stream the file from the provider CDN directly to the client
    const res = await fetch(downloadUrl, {
      signal: AbortSignal.timeout(55000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Failed to fetch media file. The download link may have expired." },
        { status: 502 }
      );
    }

    const contentType = res.headers.get("content-type") || "application/octet-stream";

    const headers = new Headers();
    headers.set("Content-Type", contentType);
    headers.set(
      "Content-Disposition",
      `attachment; filename="${safeName}.${safeExt}"`
    );
    headers.set("Cache-Control", "no-store");
    headers.set("X-Content-Type-Options", "nosniff");

    return new Response(res.body, { headers, status: 200 });
  } catch (err: any) {
    if (err.name === "TimeoutError") {
      return NextResponse.json({ error: "Download timed out. The link may have expired." }, { status: 504 });
    }
    console.error("[/api/download/file] fetch error");
    return NextResponse.json({ error: "Failed to download file" }, { status: 502 });
  }
}
