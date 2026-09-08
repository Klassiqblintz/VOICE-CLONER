import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { createRealtimeSession, InworldApiError } from "@/lib/inworld";

export const runtime = "nodejs";

export async function GET(req: Request) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  if (!user.inworldApiKey) {
    return NextResponse.json({ error: "Inworld API key not configured in settings" }, { status: 400 });
  }

  // The client should POST to /api/inworld/realtime/session to get a session URL
  // Then connect to that WebSocket URL directly
  return NextResponse.json({
    message: "POST to /api/inworld/realtime/session with session config to get WebSocket URL",
    websocketUrl: null,
  });
}