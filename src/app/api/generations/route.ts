import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteFiles } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const rows = await prisma.generation.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { voice: { select: { id: true, title: true, fishModelId: true } } },
    take: 100,
  });

  return NextResponse.json({
    generations: rows.map((g) => ({
      id: g.id,
      voiceId: g.voiceId,
      voiceTitle: g.voice.title,
      text: g.text,
      model: g.model,
      speed: g.speed,
      volume: g.volume,
      variantCount: g.variantPaths.length,
      selectedVariant: g.selectedVariant,
      createdAt: g.createdAt,
    })),
  });
}

export async function DELETE() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const rows = await prisma.generation.findMany({
    where: { userId: user.id },
    select: { id: true, variantPaths: true },
  });

  if (rows.length > 0) {
    const files = rows.flatMap((r) => r.variantPaths);
    await deleteFiles(files);
    await prisma.generation.deleteMany({ where: { userId: user.id } });
  }

  return NextResponse.json({ ok: true, deleted: rows.length });
}
