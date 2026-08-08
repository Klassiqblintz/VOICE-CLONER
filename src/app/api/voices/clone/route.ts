import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createFishVoiceModel, resolveFishApiKey, FishAuthError, FishApiError } from "@/lib/fish";
import { uploadSample } from "@/lib/storage";

export const runtime = "nodejs";

const ALLOWED_TYPES = new Set(["audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/webm", "audio/ogg", "audio/m4a", "audio/x-m4a", "audio/aac"]);
const MAX_SIZE = 25 * 1024 * 1024;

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

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
  }

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || undefined;
  const audio = formData.get("audio") as File | null;

  const titleOk = z.string().min(1, "Title is required").max(80).safeParse(title).success;
  if (!titleOk) {
    return NextResponse.json({ error: "Title is required (max 80 chars)" }, { status: 400 });
  }
  if (!audio || !(audio instanceof File)) {
    return NextResponse.json({ error: "An audio sample file is required" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(audio.type)) {
    return NextResponse.json(
      { error: "Unsupported audio type. Use .mp3, .wav, or .m4a" },
      { status: 400 }
    );
  }
  if (audio.size > MAX_SIZE) {
    return NextResponse.json({ error: "Audio file is too large (max 25MB)" }, { status: 400 });
  }

  let apiKey: string;
  try {
    apiKey = resolveFishApiKey(user.fishApiKey);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Fish API key missing";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const model = await createFishVoiceModel({
      apiKey,
      title,
      description,
      audioFile: audio,
    });

    if (model.state === "failed" || model.state === "error") {
      return NextResponse.json(
        { error: `Voice creation failed (${model.state})` },
        { status: 502 }
      );
    }

    const sampleExt = (audio.name.split(".").pop() ?? "bin").toLowerCase();
    const samplePath = `${user.id}/${model._id}.${sampleExt}`;
    await uploadSample(samplePath, audio);

    const voice = await prisma.voice.create({
      data: {
        userId: user.id,
        fishModelId: model._id,
        title: model.title ?? title,
        description: model.description ?? description ?? null,
        state: model.state ?? "created",
        samplePath,
      },
    });

    return NextResponse.json(
      {
        _id: model._id,
        title: voice.title,
        state: voice.state,
        voiceId: voice.id,
        createdAt: voice.createdAt,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof FishAuthError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof FishApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Voice cloning failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}