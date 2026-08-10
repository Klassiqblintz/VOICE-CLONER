import { NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateSpeech, resolveFishApiKey, FishAuthError, FishApiError } from "@/lib/fish";
import { downloadSample, uploadGenerationFile } from "@/lib/storage";
import { enqueueLipsyncJob, SpaceNotConfiguredError } from "@/lib/lipsync";

export const runtime = "nodejs";

const MAX_VIDEO_MB = 25;

const createSchema = z.object({
  voiceId: z.string().min(1, "Select a cloned voice"),
  text: z.string().min(1, "Text is required").max(5000),
  videoPath: z.string().min(1, "Upload a video first"),
});

export async function POST(req: Request) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payload" }, { status: 400 });
  }

  const voice = await prisma.voice.findFirst({
    where: { id: parsed.data.voiceId, userId: user.id },
  });
  if (!voice) {
    return NextResponse.json({ error: "Voice not found" }, { status: 404 });
  }
  if (voice.state !== "trained" && voice.state !== "ready") {
    return NextResponse.json({ error: "That voice is not ready yet" }, { status: 400 });
  }

  let apiKey: string;
  try {
    apiKey = resolveFishApiKey(user.fishApiKey);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Fish API key missing";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  let audioBlob: Blob;
  try {
    const res = await generateSpeech({
      apiKey,
      text: parsed.data.text,
      referenceId: voice.fishModelId,
      model: "s2.1-pro-free",
      format: "mp3",
      latency: "normal",
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return NextResponse.json({ error: `Fish Audio rejected the key (${res.status})` }, { status: 401 });
      }
      return NextResponse.json({ error: `Fish Audio TTS failed (${res.status})` }, { status: 502 });
    }
    audioBlob = await res.blob();
  } catch (e) {
    if (e instanceof FishAuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    if (e instanceof FishApiError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Could not generate speech for lipsync" }, { status: 502 });
  }

  let videoBlob: Blob;
  try {
    const downloaded = await downloadSample(parsed.data.videoPath);
    if (downloaded.size > MAX_VIDEO_MB * 1024 * 1024) {
      return NextResponse.json({ error: `Video is too large (max ${MAX_VIDEO_MB} MB)` }, { status: 400 });
    }
    videoBlob = downloaded.blob;
  } catch {
    return NextResponse.json({ error: "Could not read the uploaded video" }, { status: 400 });
  }

  let spaceJobId: string;
  try {
    spaceJobId = await enqueueLipsyncJob(videoBlob, `source-${randomUUID()}.mp4`, audioBlob);
  } catch (e) {
    if (e instanceof SpaceNotConfiguredError) {
      return NextResponse.json({ error: e.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not start the lipsync job" },
      { status: 502 }
    );
  }

  const lipsync = await prisma.lipsyncVideo.create({
    data: {
      userId: user.id,
      voiceId: voice.id,
      text: parsed.data.text,
      sourceVideoPath: parsed.data.videoPath,
      spaceJobId,
      status: "processing",
    },
  });

  return NextResponse.json({ id: lipsync.id, status: lipsync.status }, { status: 201 });
}

export async function GET() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const rows = await prisma.lipsyncVideo.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { voice: { select: { id: true, title: true } } },
    take: 100,
  });

  return NextResponse.json({
    lipsyncs: rows.map((l) => ({
      id: l.id,
      voiceId: l.voiceId,
      voiceTitle: l.voice.title,
      text: l.text,
      status: l.status,
      error: l.error,
      createdAt: l.createdAt,
      finishedAt: l.finishedAt,
    })),
  });
}
