import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { listVoices } from "@/lib/news-video/tts";

export const runtime = "nodejs";

export async function GET() {
  try {
    await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    throw e;
  }

  try {
    const voices = await listVoices();
    return NextResponse.json({ voices });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to list voices";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}