import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getInworldVoice, deleteInworldVoice, InworldApiError, resolveInworldApiKey } from "@/lib/inworld";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

export async function GET(_req: Request, { params }: { params: Params }) {
  const { id } = await params;
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const voice = await prisma.voice.findFirst({
    where: { id, userId: user.id, source: "inworld" },
  });

  if (!voice) {
    return NextResponse.json({ error: "Voice not found" }, { status: 404 });
  }

  // If we have an Inworld voice ID, fetch fresh data from Inworld API
  if (voice.inworldVoiceId) {
    try {
      const inworldVoice = await getInworldVoice(resolveInworldApiKey(user.inworldApiKey || undefined), voice.inworldVoiceId);
      return NextResponse.json({
        id: voice.id,
        inworldVoiceId: voice.inworldVoiceId,
        title: voice.title,
        description: inworldVoice.description || voice.description,
        state: voice.state,
        isCloned: inworldVoice.isCloned,
        type: inworldVoice.type,
        model: inworldVoice.model,
        stabilityMode: inworldVoice.stabilityMode,
        previewUrl: inworldVoice.previewUrl,
        samplePath: voice.samplePath,
        createdAt: voice.createdAt,
      });
    } catch (err) {
      console.warn("[inworld/voices/[id]] Failed to fetch from Inworld:", err);
    }
  }

  return NextResponse.json({
    id: voice.id,
    inworldVoiceId: voice.inworldVoiceId,
    title: voice.title,
    description: voice.description,
    state: voice.state,
    source: voice.source,
    inworldVoiceType: voice.inworldVoiceType,
    inworldModel: voice.inworldModel,
    inworldDeliveryMode: voice.inworldDeliveryMode,
    previewPath: voice.previewPath,
    samplePath: voice.samplePath,
    createdAt: voice.createdAt,
  });
}

export async function DELETE(_req: Request, { params }: { params: Params }) {
  const { id } = await params;
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const voice = await prisma.voice.findFirst({
    where: { userId: user.id, source: "inworld", OR: [{ id }, { inworldVoiceId: id }] },
  });

  if (!voice) {
    return NextResponse.json({ error: "Voice not found" }, { status: 404 });
  }

  const filesToDelete: string[] = [];
  if (voice.samplePath) filesToDelete.push(voice.samplePath);
  if (voice.previewPath) filesToDelete.push(voice.previewPath);

  try {
    if (voice.inworldVoiceId) {
      await deleteInworldVoice(resolveInworldApiKey(user.inworldApiKey || undefined), voice.inworldVoiceId);
    }
  } catch (err) {
    if (err instanceof Error) {
      console.error("[inworld/voices/[id]] Inworld delete error:", err.message);
      return NextResponse.json({ error: `Failed to delete from Inworld: ${err.message}` }, { status: 502 });
    }
    throw err;
  }

  await prisma.voice.deleteMany({ where: { userId: user.id, source: "inworld", inworldVoiceId: voice.inworldVoiceId ?? id } });

  if (filesToDelete.length > 0) {
    const { deleteFiles } = await import("@/lib/storage");
    await deleteFiles(filesToDelete);
  }

  return NextResponse.json({ success: true });
}