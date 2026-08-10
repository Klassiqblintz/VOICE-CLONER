import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createFishVoiceModel, resolveFishApiKey, FishAuthError, FishApiError } from "@/lib/fish";
import { downloadSample } from "@/lib/storage";

export const runtime = "nodejs";

const ALLOWED_EXTENSIONS = new Set(["mp3", "wav", "m4a", "mp4", "ogg", "webm", "aac", "flac", "opus"]);
const MAX_SIZE = 100 * 1024 * 1024;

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

  let body: { title?: unknown; description?: unknown; samplePath?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON body" }, { status: 400 });
  }

  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim() || undefined;
  const samplePath = String(body.samplePath ?? "");

  const titleOk = z.string().min(1, "Title is required").max(80).safeParse(title).success;
  if (!titleOk) {
    return NextResponse.json({ error: "Title is required (max 80 chars)" }, { status: 400 });
  }
  if (!samplePath.startsWith(`${user.id}/`)) {
    return NextResponse.json({ error: "Invalid sample path" }, { status: 400 });
  }

  const extension = (samplePath.split(".").pop() ?? "").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return NextResponse.json(
      { error: "Unsupported audio type. Use .mp3, .wav, .m4a or .mp4" },
      { status: 400 }
    );
  }

  let sample: { blob: Blob; size: number };
  try {
    sample = await downloadSample(samplePath);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Sample file missing";
    return NextResponse.json({ error: message }, { status: 400 });
  }
  if (sample.size > MAX_SIZE) {
    return NextResponse.json({ error: "Audio file is too large (max 100MB)" }, { status: 400 });
  }

  let apiKey: string;
  try {
    apiKey = resolveFishApiKey(user.fishApiKey);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Fish API key missing";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const audioFile = new File([sample.blob], `sample.${extension}`, {
      type: sample.blob.type || "application/octet-stream",
    });

    const model = await createFishVoiceModel({
      apiKey,
      title,
      description,
      audioFile,
    });

    if (model.state === "failed" || model.state === "error") {
      return NextResponse.json(
        { error: `Voice creation failed (${model.state})` },
        { status: 502 }
      );
    }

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
      const status = err.status >= 400 && err.status < 500 ? err.status : 502;
      return NextResponse.json({ error: err.message }, { status });
    }
    const message = err instanceof Error ? err.message : "Voice cloning failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
