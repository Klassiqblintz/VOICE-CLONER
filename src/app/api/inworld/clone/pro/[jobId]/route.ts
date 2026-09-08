import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = Promise<{ jobId: string }>;

export async function GET(_req: Request, { params }: { params: Promise<{ jobId: string }> }) {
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

  const voice = await prisma.voice.findFirst({
    where: { proCloningJobId: jobId, userId: user.id, source: "inworld" },
  });

  if (!voice) {
    return NextResponse.json({ error: "Cloning job not found" }, { status: 404 });
  }

  if (voice.proCloningStatus === "completed") {
    return NextResponse.json({
      status: "completed",
      voiceId: voice.id,
      inworldVoiceId: voice.inworldVoiceId,
      title: voice.title,
      state: voice.state,
    });
  }

  if (voice.proCloningStatus === "failed") {
    return NextResponse.json({
      status: "failed",
      error: voice.proCloningStatus,
    });
  }

  return NextResponse.json({
    status: voice.proCloningStatus,
    message: voice.proCloningStatus === "processing" ? "Professional cloning in progress..." : "Pending",
  });
}