import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { createInworldRealtimeCall, InworldApiError, resolveInworldApiKey } from "@/lib/inworld";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const sdp = (await req.text()).trim();
  if (!sdp) {
    return NextResponse.json({ error: "SDP offer is required" }, { status: 400 });
  }
  if (sdp.length > 200_000) {
    return NextResponse.json({ error: "SDP offer is too large" }, { status: 400 });
  }

  try {
    const result = await createInworldRealtimeCall(resolveInworldApiKey(user.inworldApiKey || undefined), sdp);
    return new NextResponse(result.sdp, {
      status: 200,
      headers: { "Content-Type": "application/sdp" },
    });
  } catch (err) {
    if (err instanceof InworldApiError) {
      console.error("[inworld/realtime/calls] Inworld API error:", err.message, "status:", err.status);
      const status = err.status >= 400 && err.status < 500 ? err.status : 502;
      return NextResponse.json({ error: err.message, errorCode: err.errorCode }, { status });
    }
    console.error("[inworld/realtime/calls] Unexpected error:", err);
    return NextResponse.json({ error: "Failed to start realtime session" }, { status: 502 });
  }
}