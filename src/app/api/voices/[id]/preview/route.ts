import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateSpeech, resolveFishApiKey, FishAuthError, FishApiError } from "@/lib/fish";
import { uploadGenerationFile, getSignedUrlWithName } from "@/lib/storage";

export const runtime = "nodejs";

const PREVIEW_LINE =
  "Hey there! [excited] This is my cloned voice, [pause] ready for your next big project.";

type Params = Promise<{ id: string }>;

export async function POST(req: Request, { params }: { params: Params }) {
  const { id } = await params;
  const url = new URL(req.url);
  const shareToken = url.searchParams.get("share");

  let voice;
  if (shareToken) {
    voice = await prisma.voice.findFirst({
      where: { id, shareToken },
      include: { user: { select: { fishApiKey: true } } },
    });
    if (!voice) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  } else {
    let user;
    try {
      user = await auth();
    } catch (e) {
      if (e instanceof AuthError) {
        return NextResponse.json({ error: e.message }, { status: 401 });
      }
      throw e;
    }

    voice = await prisma.voice.findFirst({
      where: { id, userId: user.id },
      include: { user: { select: { fishApiKey: true } } },
    });
    if (!voice) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  }

  if (voice.previewPath) {
    const existing = await getSignedUrlWithName(voice.previewPath);
    if (existing) {
      return NextResponse.json({ audioUrl: existing });
    }
  }

  let apiKey: string;
  try {
    apiKey = resolveFishApiKey(voice.user.fishApiKey);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Fish API key missing";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const res = await generateSpeech({
      apiKey,
      text: PREVIEW_LINE,
      referenceId: voice.fishModelId ?? undefined,
      model: "s2.1-pro-free",
      format: "mp3",
      latency: "normal",
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      let message = `Fish Audio TTS failed (${res.status})`;
      try {
        const json = JSON.parse(text);
        if (json.message) message = json.message;
      } catch {
        if (text) message = text.slice(0, 300);
      }
      return NextResponse.json({ error: message }, { status: res.status });
    }

    const previewPath = `voices/${voice.userId}/preview-${voice.fishModelId}-${randomUUID()}.mp3`;
    await uploadGenerationFile(previewPath, await res.blob());
    await prisma.voice.update({ where: { id: voice.id }, data: { previewPath } });

    const audioUrl = await getSignedUrlWithName(previewPath);
    if (!audioUrl) {
      return NextResponse.json({ error: "Could not prepare audio" }, { status: 502 });
    }
    return NextResponse.json({ audioUrl });
  } catch (err) {
    if (err instanceof FishAuthError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof FishApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Preview generation failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
