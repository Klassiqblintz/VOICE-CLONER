import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { synthesizeTts } from "@/lib/news-video/tts";
import { TtsRequest } from "@/lib/news-video/types";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    throw e;
  }

  let body;
  try {
    body = TtsRequest.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid TTS request" }, { status: 400 });
  }

  try {
    const result = await synthesizeTts(body.text, body.voiceId, body.speed);
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "TTS failed";
    console.error("tts route error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}