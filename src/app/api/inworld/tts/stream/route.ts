import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { Readable } from "stream";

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

  let body: {
    text?: unknown;
    voiceId?: unknown;
    language?: unknown;
    model?: unknown;
    deliveryMode?: unknown;
    outputFormat?: unknown;
    sampleRate?: unknown;
    temperature?: unknown;
    speed?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON body" }, { status: 400 });
  }

  const text = String(body.text ?? "").trim();
  if (!text) {
    return NextResponse.json({ error: "Text is required" }, { status: 400 });
  }

  const voiceId = String(body.voiceId ?? "").trim();
  if (!voiceId) {
    return NextResponse.json({ error: "Voice ID is required" }, { status: 400 });
  }

  // This is a simplified streaming endpoint - in production you'd use the WebSocket API
  // For now, we'll fall back to the non-streaming endpoint
  return NextResponse.json({ error: "Streaming TTS not yet implemented - use /api/inworld/tts" }, { status: 501 });
}