import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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

  const [voices, generations, presets, scripts, wallet, recent] = await Promise.all([
    prisma.voice.count({ where: { userId: user.id } }),
    prisma.generation.count({ where: { userId: user.id } }),
    prisma.preset.count({ where: { userId: user.id } }),
    prisma.script.count({ where: { userId: user.id } }),
    prisma.wallet.findUnique({ where: { userId: user.id } }),
    prisma.generation.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 7,
      select: { id: true, createdAt: true, voice: { select: { title: true } } },
    }),
  ]);

  const daily = recent.map((g) => ({
    date: g.createdAt.toISOString().slice(0, 10),
    voice: g.voice.title,
  }));

  return NextResponse.json({
    usage: {
      voices,
      generations,
      presets,
      scripts,
      availableCredits: wallet?.availableCredits ?? 0,
      lifetimeSpentCredits: wallet?.lifetimeSpentCredits ?? 0,
      tier: wallet?.tier ?? "free",
      daily,
    },
  });
}
