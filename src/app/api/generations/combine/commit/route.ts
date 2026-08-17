import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteFiles } from "@/lib/storage";

export const runtime = "nodejs";

const MODELS = new Set(["s2.1-pro", "s2.1-pro-free"]);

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
    path?: unknown;
    segmentIds?: unknown;
    text?: unknown;
    voiceId?: unknown;
    model?: unknown;
  };

  const path = typeof body.path === "string" ? body.path : "";
  const segmentIds = Array.isArray(body.segmentIds)
    ? [...new Set(body.segmentIds.map(String))].slice(0, 20)
    : [];
  const text = typeof body.text === "string" ? body.text : "";
  const voiceId = typeof body.voiceId === "string" ? body.voiceId : "";
  const model = typeof body.model === "string" && MODELS.has(body.model) ? body.model : "s2.1-pro-free";

  if (!path.startsWith(`generations/${user.id}/`) || !path.endsWith(".mp3")) {
    return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
  }
  if (segmentIds.length === 0) {
    return NextResponse.json({ error: "No segments to combine" }, { status: 400 });
  }
  if (!voiceId) {
    return NextResponse.json({ error: "Voice is required" }, { status: 400 });
  }
  if (!text.trim()) {
    return NextResponse.json({ error: "Text is required" }, { status: 400 });
  }

  const voice = await prisma.voice.findFirst({ where: { id: voiceId, userId: user.id } });
  if (!voice) {
    return NextResponse.json({ error: "Voice not found" }, { status: 404 });
  }

  const segments = await prisma.generation.findMany({
    where: { id: { in: segmentIds }, userId: user.id },
    select: { id: true, variantPaths: true },
  });
  if (segments.length === 0) {
    return NextResponse.json({ error: "Segments not found" }, { status: 404 });
  }

  const generation = await prisma.generation.create({
    data: {
      userId: user.id,
      voiceId: voice.id,
      text,
      tagMode: text.includes("["),
      model,
      speed: 1,
      volume: 0,
      normalizeLoudness: true,
      normalize: true,
      variantPaths: [path],
    },
  });

  const segmentPaths = segments.flatMap((s) => s.variantPaths);
  await deleteFiles(segmentPaths);
  await prisma.generation.deleteMany({ where: { id: { in: segments.map((s) => s.id) } } });

  return NextResponse.json({ generationId: generation.id }, { status: 201 });
}