import { NextRequest, NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { synthesizeInworldTTS, InworldApiError, resolveInworldApiKey } from "@/lib/inworld";
import { uploadGenerationFile, getSignedUrlWithName } from "@/lib/storage";

export const runtime = "nodejs";

const PREVIEW_TEXT =
  "Hi, I'm a voice generated with Klassiq Voice. This is a short preview of my voice.";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const { id } = await params;
  const voiceId = String(id ?? "").trim();
  if (!voiceId) {
    return NextResponse.json({ error: "Voice ID is required" }, { status: 400 });
  }

  const voice = await prisma.voice.findFirst({
    where: {
      userId: user.id,
      source: "inworld",
      OR: [{ id: voiceId }, { inworldVoiceId: voiceId }],
    },
  });
  if (!voice || !voice.inworldVoiceId) {
    return NextResponse.json({ error: "Voice not found or not an Inworld voice" }, { status: 404 });
  }

  try {
    const blob = await synthesizeInworldTTS(resolveInworldApiKey(user.inworldApiKey || undefined), {
      text: PREVIEW_TEXT,
      voiceId: voice.inworldVoiceId,
      model: "inworld-tts-2",
      outputFormat: "mp3",
      sampleRate: 24000,
    });

    const previewId = `prev-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const storagePath = `previews/${user.id}/${previewId}.mp3`;

    await uploadGenerationFile(storagePath, blob);
    const audioUrl = await getSignedUrlWithName(storagePath);

    if (!audioUrl) {
      return NextResponse.json({ error: "Could not prepare audio URL" }, { status: 502 });
    }

    return NextResponse.json({ audioUrl }, { status: 201 });
  } catch (err) {
    if (err instanceof InworldApiError) {
      console.error("[inworld/voices/preview] Inworld API error:", err.message, "status:", err.status);
      const status = err.status >= 400 && err.status < 500 ? err.status : 502;
      return NextResponse.json({ error: err.message, errorCode: err.errorCode }, { status });
    }
    console.error("[inworld/voices/preview] Unexpected error:", err);
    const message = err instanceof Error ? err.message : "Preview generation failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}