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

  const candidates = (design.candidates as unknown as string[]) ?? [];
  if (design.status === "completed" || (candidates.length > 0 && design.status !== "failed")) {
    return NextResponse.json({
      status: "completed",
      candidates,
      voiceId: candidates[0],
    });
  }

  return NextResponse.json({
    status: design.status,
    candidates,
  });
}