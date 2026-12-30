import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteFiles } from "@/lib/storage";
import { deleteInworldVoiceForRow } from "@/lib/inworld-reconcile";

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

  const body = (await req.json().catch(() => ({}))) as { ids?: string[] };
  const ids = Array.isArray(body.ids) ? [...new Set(body.ids)].slice(0, 100) : [];
  if (ids.length === 0) {
    return NextResponse.json({ error: "No voices selected" }, { status: 400 });
  }

  const voices = await prisma.voice.findMany({
    where: { id: { in: ids }, userId: user.id },
    include: { generations: { select: { variantPaths: true } } },
  });
  if (voices.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const voiceIds = voices.map((v) => v.id);
  const paths = voices.flatMap((v) => [
    ...(v.samplePath ? [v.samplePath] : []),
    ...(v.previewPath ? [v.previewPath] : []),
    ...v.generations.flatMap((g) => g.variantPaths),
  ]);
  await deleteFiles(paths);

  for (const v of voices) {
    if (v.source === "inworld" && v.inworldVoiceId) {
      await deleteInworldVoiceForRow(user.inworldApiKey, v.inworldVoiceId);
    }
  }

  await prisma.$transaction([
    prisma.preset.deleteMany({ where: { voiceId: { in: voiceIds } } }),
    prisma.generation.deleteMany({ where: { voiceId: { in: voiceIds } } }),
    prisma.voice.deleteMany({ where: { id: { in: voiceIds } } }),
  ]);

  return NextResponse.json({ deleted: voices.length });
}