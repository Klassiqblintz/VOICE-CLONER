import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { synthesizeInworldTTS, InworldApiError, resolveInworldApiKey } from "@/lib/inworld";
import { uploadGenerationFile, getSignedUrlWithName } from "@/lib/storage";
import { z } from "zod";

export const runtime = "nodejs";

const MAX_TEXT_LENGTH = 5000;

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
    speed?: unknown;
    temperature?: unknown;
    outputFormat?: unknown;
    sampleRate?: unknown;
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
  if (text.length > MAX_TEXT_LENGTH) {
    return NextResponse.json({ error: `Text too long (max ${MAX_TEXT_LENGTH} chars)` }, { status: 400 });
  }

  const voiceId = String(body.voiceId ?? "").trim();
  if (!voiceId) {
    return NextResponse.json({ error: "Voice ID is required" }, { status: 400 });
  }

  // Verify voice belongs to user and is Inworld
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

  const language = String(body.language ?? "").trim() || undefined;
  const model = String(body.model ?? "inworld-tts-2") as "inworld-tts-2" | "inworld-tts-1.5-max" | "inworld-tts-1.5-mini";
  const deliveryMode = String(body.deliveryMode ?? "BALANCED") as "STABLE" | "BALANCED" | "EXPRESSIVE";
  const speed = Number(body.speed ?? 1);
  const temperature = Number(body.temperature ?? 0.7);
  const outputFormat = String(body.outputFormat ?? "mp3") as "mp3" | "pcm" | "wav" | "opus" | "mulaw" | "alaw";
  const sampleRate = Number(body.sampleRate ?? 24000);

  // Validate ranges
  if (speed < 0.5 || speed > 2.0) {
    return NextResponse.json({ error: "Speed must be between 0.5 and 2.0" }, { status: 400 });
  }
  if (temperature < 0 || temperature > 2) {
    return NextResponse.json({ error: "Temperature must be between 0 and 2" }, { status: 400 });
  }

  const generationConfig = {
    speed,
    temperature,
    ...(deliveryMode && { delivery_mode: deliveryMode }),
  };

  try {
    const { synthesizeInworldTTS } = await import("@/lib/inworld");
    const blob = await synthesizeInworldTTS(resolveInworldApiKey(resolveInworldApiKey(user.inworldApiKey || undefined)), {
      text,
      voiceId: voice.inworldVoiceId!,
      model,
      deliveryMode,
      language,
      outputFormat,
      sampleRate,
      temperature,
      speed,
    });

    const generationId = `gen-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const ext = outputFormat === "wav" ? "wav" : outputFormat;
    const storagePath = `generations/${user.id}/${generationId}.${ext}`;

    await uploadGenerationFile(storagePath, blob);
    const audioUrl = await getSignedUrlWithName(storagePath);

    if (!audioUrl) {
      return NextResponse.json({ error: "Could not prepare audio URL" }, { status: 502 });
    }

    // Store generation record
    await prisma.generation.create({
      data: {
        userId: user.id,
        voiceId: voice.id,
        text,
        model,
        speed,
        volume: 0,
        normalizeLoudness: true,
        normalize: true,
        variantPaths: [storagePath],
        inworldModel: model,
        inworldDeliveryMode: deliveryMode,
      },
    });

    return NextResponse.json(
      {
        audioUrl,
        generationId,
        format: outputFormat,
        duration: null,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof InworldApiError) {
      console.error("[inworld/tts] Inworld API error:", err.message, "status:", err.status);
      const status = err.status >= 400 && err.status < 500 ? err.status : 502;
      return NextResponse.json({ error: err.message, errorCode: err.errorCode }, { status });
    }
    console.error("[inworld/tts] Unexpected error:", err);
    const message = err instanceof Error ? err.message : "Speech generation failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}