import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = Promise<{ jobId: string }>;

export async function POST(req: Request, { params }: { params: Params }) {
  const { jobId } = await params;
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  let body: { candidateId?: unknown; title?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON body" }, { status: 400 });
  }

  const candidateId = String(body.candidateId ?? "").trim();
  const title = String(body.title ?? "").trim();

  if (!candidateId) {
    return NextResponse.json({ error: "Candidate voice ID is required" }, { status: 400 });
  }
  if (!title) {
    return NextResponse.json({ error: "A voice name is required" }, { status: 400 });
  }
  if (title.length > 80) {
    return NextResponse.json({ error: "Title must be 80 characters or less" }, { status: 400 });
  }

  // Ensure the candidate belongs to this user's design job before saving
  try {
    const { getInworldVoice, getDesignJobStatus, resolveInworldApiKey } = await import("@/lib/inworld");
    const job = await getDesignJobStatus(resolveInworldApiKey(user.inworldApiKey || undefined), jobId);
    const voiceIds = job.voiceIds ?? [];
    if (!voiceIds.includes(candidateId)) {
      // Candidate may not be listed yet — verify directly instead of blocking
      await getInworldVoice(resolveInworldApiKey(user.inworldApiKey || undefined), candidateId).catch(() => {
        throw new Error("Candidate voice not found");
      });
    }
  } catch (err) {
    if (err instanceof Error) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }

  const existing = await prisma.voice.findFirst({
    where: { userId: user.id, inworldVoiceId: candidateId, source: "inworld" },
  });
  if (existing) {
    return NextResponse.json({
      id: existing.id,
      title: existing.title,
      message: "Voice already in your library",
    });
  }

  const row = await prisma.voice.create({
    data: {
      userId: user.id,
      source: "inworld",
      fishModelId: null,
      inworldVoiceId: candidateId,
      inworldVoiceType: "designed",
      inworldModel: "inworld-tts-2",
      inworldDeliveryMode: "BALANCED",
      title,
      description: `Designed voice · ${candidateId}`,
      state: "ready",
    },
  });

  return NextResponse.json(
    {
      id: row.id,
      inworldVoiceId: candidateId,
      title: row.title,
      message: "Designed voice saved to your library",
    },
    { status: 201 }
  );
}