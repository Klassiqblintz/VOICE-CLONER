import { NextRequest, NextResponse } from "next/server";
import { analyzeUrl } from "@/lib/downloader/provider-router";
import { auth, AuthError } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  // Authentication guard
  try {
    await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    throw e;
  }

  let body: { url?: string } | null = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
  if (!rawUrl) {
    return NextResponse.json({ error: "Missing URL" }, { status: 400 });
  }
  if (rawUrl.length > 2048) {
    return NextResponse.json({ error: "URL too long" }, { status: 400 });
  }

  try {
    const result = await analyzeUrl(rawUrl);

    if (!result.ok) {
      const status =
        result.errorType === "config_error" ? 500 :
        result.errorType === "rate_limit" ? 429 :
        result.errorType === "not_found" ? 404 :
        result.errorType === "unsupported_platform" ? 400 :
        result.errorType === "platform_disabled" ? 400 :
        result.errorType === "timeout" ? 504 :
        result.errorType === "network_error" ? 502 :
        422;

      return NextResponse.json(
        { error: result.error || "Analysis failed", errorType: result.errorType },
        { status }
      );
    }

    return NextResponse.json(result.data);
  } catch (e) {
    console.error("[/api/download] analyze error");
    return NextResponse.json({ error: "Failed to analyze media" }, { status: 500 });
  }
}
