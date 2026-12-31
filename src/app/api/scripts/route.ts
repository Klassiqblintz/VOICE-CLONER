import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export const runtime = "nodejs";

const scriptSchema = z.object({
  name: z.string().min(1, "Name is required").max(80),
  text: z.string().min(1, "Script text is required").max(20000),
  voiceId: z.string().nullable().optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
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

  const scripts = await prisma.script.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ scripts });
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = scriptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid script" },
      { status: 400 }
    );
  }

  const count = await prisma.script.count({ where: { userId: user.id } });
  if (count >= 100) {
    return NextResponse.json({ error: "Script limit reached (100) — delete one first" }, { status: 400 });
  }

  const script = await prisma.script.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      text: parsed.data.text,
      voiceId: parsed.data.voiceId ?? null,
      settings: (parsed.data.settings ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });

  return NextResponse.json({ script }, { status: 201 });
}
