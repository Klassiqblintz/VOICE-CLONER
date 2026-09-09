import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = Promise<{ jobId: string }>;

export async function GET(_req: Request, { params }: { params: Params }) {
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

  // Voice design is synchronous; the "job" is just the persisted VoiceDesign row.
  const design = await prisma.voiceDesign.findFirst({
    where: { id: jobId, userId: user.id },
    select: { status: true, candidates: true },
  });

  if (!design) {
    return NextResponse.json({ status: "not_found", candidates: [] }, { status: 404 });
  }

  const raw = Array.isArray(design.candidates as unknown) ? (design.candidates as unknown as unknown[]) : [];
  const candidateEntries = raw
    .map((c) => {
      if (typeof c === "string") return { voiceId: c, previewText: undefined, previewAudio: undefined };
      const o = c as { voiceId?: unknown; previewText?: unknown; previewAudio?: unknown };
      const voiceId = String(o.voiceId ?? "").trim();
      if (!voiceId) return null;
      return {
        voiceId,
        previewText: typeof o.previewText === "string" ? o.previewText : undefined,
        previewAudio: typeof o.previewAudio === "string" ? o.previewAudio : undefined,
      };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);

  const candidates = candidateEntries.map((c) => ({
    voiceId: c.voiceId,
    previewText: c.previewText ?? undefined,
    previewAudio: c.previewAudio ?? undefined,
  }));

  const voiceId = candidates[0]?.voiceId;
  if (design.status === "completed" || (candidates.length > 0 && design.status !== "failed")) {
    return NextResponse.json({
      status: "completed",
      candidates,
      voiceId,
    });
  }

  return NextResponse.json({
    status: design.status,
    candidates,
    voiceId,
  });
}