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

  // Forward the SDP byte-for-byte — trimming or re-encoding it (stripping the
  // trailing CRLF, normalizing line endings) breaks Inworld's SDP parser.
  const rawSdp = await req.text();
  if (!rawSdp.trim()) {
    return NextResponse.json({ error: "SDP offer is required" }, { status: 400 });
  }
  if (rawSdp.length > 200_000) {
    return NextResponse.json({ error: "SDP offer is too large" }, { status: 400 });
  }

  try {
    const result = await createInworldRealtimeCall(resolveInworldApiKey(user.inworldApiKey || undefined), rawSdp);
    return new NextResponse(result.sdp, {
      status: 200,
      headers: { "Content-Type": "application/sdp" },
    });
  } catch (err) {
    if (err instanceof InworldApiError) {
      console.error("[inworld/realtime/calls] Inworld API error:", err.message, "status:", err.status);
      const status = err.status >= 400 && err.status < 500 ? err.status : 502;
      const preview = rawSdp.slice(0, 120).replace(/[\r\n]+/g, "\\n");
      return NextResponse.json({ error: `${err.message} (offer ${rawSdp.length} bytes, starts: ${preview})`, errorCode: err.errorCode }, { status });
    }
    console.error("[inworld/realtime/calls] Unexpected error:", err);
    return NextResponse.json({ error: "Failed to start realtime session" }, { status: 502 });
  }
}