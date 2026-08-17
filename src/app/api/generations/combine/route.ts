import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSampleUploadUrl } from "@/lib/storage";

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

  const body = (await req.json().catch(() => ({}))) as {
    segmentIds?: unknown;
    voiceId?: unknown;
    text?: unknown;
  };

  const segmentIds = Array.isArray(body.segmentIds)
    ? [...new Set(body.segmentIds.map(String))].slice(0, 20)
    : [];
  const voiceId = typeof body.voiceId === "string" ? body.voiceId : "";
  const text = typeof body.text === "string" ? body.text : "";

  if (segmentIds.length === 0) {
    return NextResponse.json({ error: "No segments to combine" }, { status: 400 });
  }
  if (!voiceId) {
    return NextResponse.json({ error: "Voice is required" }, { status: 400 });
  }
  if (!text.trim() || text.length > 5000) {
    return NextResponse.json({ error: "Text is required (max 5000 chars)" }, { status: 400 });
  }

  const voice = await prisma.voice.findFirst({ where: { id: voiceId, userId: user.id } });
  if (!voice) {
    return NextResponse.json({ error: "Voice not found" }, { status: 404 });
  }

  const segments = await prisma.generation.findMany({
    where: { id: { in: segmentIds }, userId: user.id },
    select: { id: true },
  });
  if (segments.length === 0) {
    return NextResponse.json({ error: "Segments not found" }, { status: 404 });
  }

  const generationId = randomUUID();
  const path = `generations/${user.id}/${generationId}/0.mp3`;

  try {
    const uploadUrl = await createSampleUploadUrl(path);
    return NextResponse.json({ uploadUrl, path, generationId });
  } catch {
    return NextResponse.json(
      { error: "Could not prepare the merge upload. Please try again." },
      { status: 502 }
    );
  }
}