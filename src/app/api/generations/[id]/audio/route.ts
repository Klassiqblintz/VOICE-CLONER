import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSignedUrlWithName } from "@/lib/storage";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

export async function GET(req: Request, { params }: { params: Params }) {
  const { id } = await params;
  const url = new URL(req.url);
  const variant = Number(url.searchParams.get("variant") ?? 0);
  const download = url.searchParams.get("download") === "1";
  const shareToken = url.searchParams.get("share");

  let generation;
  if (shareToken) {
    generation = await prisma.generation.findFirst({
      where: { id, shareToken },
      include: { voice: { select: { title: true } } },
    });
    if (!generation) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (generation.shareExpiresAt && generation.shareExpiresAt < new Date()) {
      return NextResponse.json({ error: "This share link has expired" }, { status: 410 });
    }
  } else {
    let user;
    try {
      user = await auth();
    } catch (e) {
      if (e instanceof AuthError) {
        return NextResponse.json({ error: e.message }, { status: 401 });
      }
      throw e;
    }

    generation = await prisma.generation.findFirst({
      where: { id, userId: user.id },
      include: { voice: { select: { title: true } } },
    });
    if (!generation) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  }

  const path = generation.variantPaths[variant];
  if (!path) {
    return NextResponse.json({ error: "Variant not found" }, { status: 404 });
  }

  const signedUrl = await getSignedUrlWithName(
    path,
    download
      ? `klassiq-${generation.voice.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-variant-${variant + 1}.mp3`
      : undefined
  );
  if (!signedUrl) {
    return NextResponse.json({ error: "Audio file missing" }, { status: 404 });
  }

  return NextResponse.redirect(signedUrl, 307);
}
