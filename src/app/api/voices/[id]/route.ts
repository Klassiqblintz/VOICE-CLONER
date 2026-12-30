import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteFiles } from "@/lib/storage";
import { deleteInworldVoiceForRow } from "@/lib/inworld-reconcile";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

export async function DELETE(_req: Request, { params }: { params: Params }) {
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

  const voice = await prisma.voice.findFirst({
    where: { id, userId: user.id },
    include: { generations: { select: { variantPaths: true } } },
  });
  if (!voice) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const paths = [
    ...(voice.samplePath ? [voice.samplePath] : []),
    ...(voice.previewPath ? [voice.previewPath] : []),
    ...voice.generations.flatMap((g) => g.variantPaths),
  ];
  await deleteFiles(paths);

  if (voice.source === "inworld" && voice.inworldVoiceId) {
    await deleteInworldVoiceForRow(user.inworldApiKey, voice.inworldVoiceId);
  }

  await prisma.voice.delete({ where: { id: voice.id } });

  return NextResponse.json({ ok: true });
}