import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

export async function POST(_req: Request, { params }: { params: Params }) {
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
    select: { id: true, shareToken: true },
  });
  if (!voice) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let shareToken = voice.shareToken;
  if (!shareToken) {
    shareToken = randomUUID().replace(/-/g, "");
    await prisma.voice.update({
      where: { id: voice.id },
      data: { shareToken, sharedAt: new Date() },
    });
  }

  return NextResponse.json({ shareToken, url: `/v/${shareToken}` });
}