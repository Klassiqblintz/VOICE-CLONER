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

  // Allow known CDN domains for media delivery
  const allowedDomains = [
    "fbcdn.net", "fbcdn.com", "facebook.com", // Facebook CDN
    "ytimg.com", "googlevideo.com", "yt3.googleusercontent.com", // YouTube CDN
    "cdninstagram.com", "scontent.xx.fbcdn.net", "scontent.cdninstagram.com", // Instagram CDN
    "p.rapidapi.com", // RapidAPI tunnels
  ];
  const host = url.hostname.toLowerCase();
  const isAllowed = allowedDomains.some(d => host.includes(d));
  if (!isAllowed) {
    return NextResponse.json({ error: "Download URL not from an allowed domain" }, { status: 400 });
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
