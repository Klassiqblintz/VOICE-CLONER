import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const body = (await req.json().catch(() => ({}))) as { ids?: string[] };
  const ids = Array.isArray(body.ids) && body.ids.length > 0 ? body.ids : undefined;

  const voices = await prisma.voice.findMany({
    where: { userId: user.id, ...(ids ? { id: { in: ids } } : {}) },
    include: { generations: { select: { text: true, createdAt: true } } },
    orderBy: { createdAt: "desc" },
  });

  const exportData = voices.map((v) => ({
    id: v.id,
    title: v.title,
    description: v.description,
    model: v.fishModelId,
    state: v.state,
    createdAt: v.createdAt.toISOString(),
    generationCount: v.generations.length,
    totalWords: v.generations.reduce((sum, g) => sum + g.text.split(/\s+/).length, 0),
  }));

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    count: exportData.length,
    voices: exportData,
  });
}