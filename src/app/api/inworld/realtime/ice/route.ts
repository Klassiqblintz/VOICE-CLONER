import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { fetchInworldIceServers, InworldApiError, resolveInworldApiKey } from "@/lib/inworld";

export const runtime = "nodejs";

export async function GET() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  try {
    const ice_servers = await fetchInworldIceServers(resolveInworldApiKey(user.inworldApiKey || undefined));
    return NextResponse.json({ ice_servers });
  } catch (err) {
    if (err instanceof InworldApiError) {
      console.error("[inworld/realtime/ice] Inworld API error:", err.message, "status:", err.status);
      const status = err.status >= 400 && err.status < 500 ? err.status : 502;
      return NextResponse.json({ error: err.message, errorCode: err.errorCode }, { status });
    }
    console.error("[inworld/realtime/ice] Unexpected error:", err);
    // ICE server config is non-critical; clients can still try with system STUN
    return NextResponse.json({ ice_servers: [] });
  }
}