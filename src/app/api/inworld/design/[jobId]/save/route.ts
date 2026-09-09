import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { InworldApiError, publishInworldVoice, resolveInworldApiKey } from "@/lib/inworld";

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
  const design = await prisma.voiceDesign.findFirst({
    where: { id: jobId, userId: user.id },
    select: { candidates: true },
  });

  if (!design) {
    return NextResponse.json({ error: "Design job not found" }, { status: 404 });
  }

  const raw = Array.isArray(design.candidates as unknown) ? (design.candidates as unknown as unknown[]) : [];
  const candidateIds = raw.map((c: unknown) =>
    typeof c === "string" ? c : String((c as { voiceId?: unknown })?.voiceId ?? "")
  );
  if (!candidateIds.includes(candidateId)) {
    return NextResponse.json({ error: "Candidate voice not part of this design job" }, { status: 400 });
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

  try {
    const apiKey = resolveInworldApiKey(user.inworldApiKey || undefined);
    const published = await publishInworldVoice(apiKey, candidateId, {
      displayName: title,
      description: `Designed voice · ${candidateId}`,
    });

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
        description: published.description ?? `Designed voice · ${candidateId}`,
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
  } catch (err) {
    if (err instanceof InworldApiError) {
      console.error("[inworld/design/[jobId]/save] Inworld API error:", err.message, "status:", err.status);
      const status = err.status >= 400 && err.status < 500 ? err.status : 502;
      return NextResponse.json({ error: err.message, errorCode: err.errorCode }, { status });
    }
    console.error("[inworld/design/[jobId]/save] Unexpected error:", err);
    const message = err instanceof Error ? err.message : "Saving designed voice failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}