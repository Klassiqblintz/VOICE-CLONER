import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

const patchSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  text: z.string().min(1).max(20000).optional(),
  voiceId: z.string().nullable().optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

export async function PATCH(req: Request, { params }: { params: Params }) {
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
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid script" },
      { status: 400 }
    );
  }

  const existing = await prisma.script.findFirst({ where: { id, userId: user.id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const script = await prisma.script.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.text !== undefined ? { text: parsed.data.text } : {}),
      ...(parsed.data.voiceId !== undefined ? { voiceId: parsed.data.voiceId } : {}),
      ...(parsed.data.settings !== undefined ? { settings: parsed.data.settings as Prisma.InputJsonValue } : {}),
    },
  });

  return NextResponse.json({ script });
}

export async function DELETE(_req: Request, { params }: { params: Params }) {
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
  const script = await prisma.script.findFirst({ where: { id, userId: user.id } });
  if (!script) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.script.delete({ where: { id: script.id } });
  return NextResponse.json({ ok: true });
}
