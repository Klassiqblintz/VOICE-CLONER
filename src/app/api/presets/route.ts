import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const presetSchema = z.object({
  name: z.string().min(1, "Name is required").max(60),
  voiceId: z.string().min(1),
  model: z.enum(["s2.1-pro", "s2.1-pro-free"]).default("s2.1-pro-free"),
  speed: z.number().min(0.5).max(2).default(1),
  volume: z.number().min(-20).max(20).default(0),
  normalizeLoudness: z.boolean().default(true),
  normalize: z.boolean().default(true),
  tagMode: z.boolean().default(true),
  strongEmotions: z.boolean().default(false),
  expressiveness: z.number().min(0.5).max(1).default(0.7),
  tags: z.array(z.string()).optional(),
});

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

  const presets = await prisma.preset.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  const parsedPresets = presets.map((p) => {
    let tags: string[] = [];
    try {
      const parsed = JSON.parse(p.tags || "[]");
      tags = Array.isArray(parsed) ? parsed : [];
    } catch {
      tags = [];
    }
    return { ...p, tags };
  });

  return NextResponse.json({ presets: parsedPresets });
}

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

  let body: Record<string, unknown> | undefined;
  try {
    body = await req.json() as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = presetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid preset" },
      { status: 400 }
    );
  }

  const tagsField = parsed.data.tags?.length ? JSON.stringify(parsed.data.tags) : "";
  const count = await prisma.preset.count({ where: { userId: user.id } });
  if (count >= 20) {
    return NextResponse.json({ error: "Preset limit reached (20) — delete one first" }, { status: 400 });
  }

  const voice = await prisma.voice.findFirst({
    where: { id: parsed.data.voiceId, userId: user.id },
  });
  if (!voice) {
    return NextResponse.json({ error: "Voice not found" }, { status: 400 });
  }

  const { tags: _tags, ...rest } = parsed.data;
  void _tags;
  const createData = { userId: user.id, ...rest, tags: tagsField };
  const preset = await prisma.preset.create({ data: createData });

  return NextResponse.json({ preset }, { status: 201 });
}
