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

  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - 29);

  const generations = await prisma.generation.findMany({
    where: { userId: user.id, createdAt: { gte: since } },
    select: { createdAt: true, text: true, voice: { select: { title: true } } },
  });

  const totalGenerations = generations.length;
  const totalWords = generations.reduce((sum, g) => sum + g.text.split(/\s+/).length, 0);

  const daily: { date: string; count: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const day = new Date(since);
    day.setDate(since.getDate() + i);
    const key = day.toISOString().slice(0, 10);
    daily.push({
      date: key.slice(5),
      count: generations.filter((g) => g.createdAt.toISOString().slice(0, 10) === key).length,
    });
  }

  const voiceCounts = new Map<string, number>();
  for (const g of generations) {
    voiceCounts.set(g.voice.title, (voiceCounts.get(g.voice.title) ?? 0) + 1);
  }
  const topVoices = [...voiceCounts.entries()]
    .map(([title, count]) => ({ title, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return NextResponse.json({
    totalGenerations,
    totalWords,
    totalMinutes: Math.round((totalWords / 150) * 10) / 10,
    daily,
    topVoices,
  });
}