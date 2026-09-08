import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cloneInworldVoice, InworldApiError, resolveInworldApiKey } from "@/lib/inworld";

export const runtime = "nodejs";

const ALLOWED_EXTENSIONS = new Set(["mp3", "wav", "m4a", "mp4", "ogg", "webm", "flac", "opus"]);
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

  let body: { title?: unknown; description?: unknown; samplePath?: unknown; language?: unknown; accent?: unknown; type?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON body" }, { status: 400 });
  }

  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim() || undefined;
  const samplePath = String(body.samplePath ?? "");
  const language = String(body.language ?? "").trim() || "en";
  const accent = String(body.accent ?? "").trim() || undefined;
  const type = String(body.type ?? "instant") as "instant" | "professional";

  if (!title) {
    return NextResponse.json({ error: "Title is required (max 80 chars)" }, { status: 400 });
  }
  if (title.length > 80) {
    return NextResponse.json({ error: "Title must be 80 characters or less" }, { status: 400 });
  }
  if (!samplePath.startsWith(`${user.id}/`)) {
    return NextResponse.json({ error: "Invalid sample path" }, { status: 400 });
  }

  const extension = (samplePath.split(".").pop() ?? "").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return NextResponse.json(
      { error: "Unsupported audio type. Use mp3, wav, m4a, mp4, ogg, webm, flac, or opus" },
      { status: 400 }
    );
  }

  let sample: { blob: Blob; size: number };
  try {
    const { downloadSample } = await import("@/lib/storage");
    sample = await downloadSample(samplePath);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Sample file missing";
    return NextResponse.json({ error: message }, { status: 400 });
  }
  if (sample.size > MAX_SIZE) {
    return NextResponse.json({ error: "Audio file is too large (max 100MB)" }, { status: 400 });
  }

  try {
    const audioFile = new File([sample.blob], `sample.${extension}`, {
      type: sample.blob.type || "application/octet-stream",
    });

    const voice = await cloneInworldVoice(resolveInworldApiKey(resolveInworldApiKey(user.inworldApiKey || undefined)), {
      sampleFile: audioFile,
      voiceName: title,
      type,
    });

    // For professional cloning, it returns a jobId - we need to poll
    if (type === "professional" && voice.jobId) {
      const row = await prisma.voice.create({
        data: {
          userId: user.id,
          source: "inworld",
          inworldVoiceId: voice.voiceId,
          inworldVoiceType: "professional",
          inworldModel: "inworld-tts-2",
          inworldDeliveryMode: "BALANCED",
          title,
          description: description ?? null,
          state: "processing",
          proCloningStatus: "processing",
          proCloningJobId: voice.jobId,
          samplePath,
        },
      });

      return NextResponse.json(
        {
          id: row.id,
          title: row.title,
          state: row.state,
          proCloningStatus: row.proCloningStatus,
          proCloningJobId: row.proCloningJobId,
          createdAt: row.createdAt,
        },
        { status: 201 }
      );
    }

    // Instant clone - ready immediately
    const row = await prisma.voice.create({
      data: {
        userId: user.id,
        source: "inworld",
        inworldVoiceId: voice.voiceId,
        inworldVoiceType: "instant",
        inworldModel: "inworld-tts-2",
        inworldDeliveryMode: "BALANCED",
        title,
        description: description ?? null,
        state: "ready",
        samplePath,
      },
    });

    return NextResponse.json(
      {
        id: row.id,
        inworldVoiceId: voice.voiceId,
        title: row.title,
        state: row.state,
        createdAt: row.createdAt,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof InworldApiError) {
      console.error("[inworld/clone] Inworld API error:", err.message, "status:", err.status);
      const status = err.status >= 400 && err.status < 500 ? err.status : 502;
      return NextResponse.json({ error: err.message, errorCode: err.errorCode }, { status });
    }
    console.error("[inworld/clone] Unexpected error:", err);
    const message = err instanceof Error ? err.message : "Voice cloning failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}