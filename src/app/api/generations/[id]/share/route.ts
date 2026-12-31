import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

export async function POST(req: Request, { params }: { params: Params }) {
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
  const body = (await req.json().catch(() => ({}))) as { expiresInDays?: number | null };
  const expiresInDays =
    typeof body.expiresInDays === "number" && body.expiresInDays > 0
      ? Math.min(body.expiresInDays, 365)
      : null;
  const shareExpiresAt = expiresInDays
    ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  const generation = await prisma.generation.findFirst({
    where: { id, userId: user.id },
    select: { id: true, shareToken: true },
  });
  if (!generation) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let shareToken = generation.shareToken;
  if (shareToken) {
    await prisma.generation.update({
      where: { id: generation.id },
      data: { shareExpiresAt },
    });
  } else {
    shareToken = randomUUID().replace(/-/g, "");
    await prisma.generation.update({
      where: { id: generation.id },
      data: { shareToken, sharedAt: new Date(), shareExpiresAt },
    });
  }

  return NextResponse.json({
    shareToken,
    url: `/s/${shareToken}`,
    expiresAt: shareExpiresAt?.toISOString() ?? null,
  });
}