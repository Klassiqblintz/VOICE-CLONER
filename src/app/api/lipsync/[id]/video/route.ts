import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSignedUrlWithName } from "@/lib/storage";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

export async function GET(req: Request, { params }: { params: Params }) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const { id } = await params;
  const download = new URL(req.url).searchParams.get("download") === "1";

  const lipsync = await prisma.lipsyncVideo.findFirst({
    where: { id, userId: user.id },
    include: { voice: { select: { title: true } } },
  });
  if (!lipsync || !lipsync.videoPath) {
    return NextResponse.json({ error: "Video not found" }, { status: 404 });
  }

  const signedUrl = await getSignedUrlWithName(
    lipsync.videoPath,
    download
      ? `klassiq-${lipsync.voice.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-lipsync.mp4`
      : undefined
  );
  if (!signedUrl) {
    return NextResponse.json({ error: "Video file missing" }, { status: 404 });
  }

  return NextResponse.redirect(signedUrl, 307);
}
