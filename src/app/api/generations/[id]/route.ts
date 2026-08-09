import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteFiles } from "@/lib/storage";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

const patchSchema = z.object({
  selectedVariant: z.number().int().min(0).max(2).nullable(),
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
  const generation = await prisma.generation.findFirst({
    where: { id, userId: user.id },
  });
  if (!generation) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid selection" }, { status: 400 });
  }

  if (parsed.data.selectedVariant !== null && parsed.data.selectedVariant >= generation.variantPaths.length) {
    return NextResponse.json({ error: "Invalid variant index" }, { status: 400 });
  }

  await prisma.generation.update({
    where: { id: generation.id },
    data: { selectedVariant: parsed.data.selectedVariant },
  });

  return NextResponse.json({ ok: true });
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
  const generation = await prisma.generation.findFirst({
    where: { id, userId: user.id },
  });
  if (!generation) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await deleteFiles(generation.variantPaths);
  await prisma.generation.delete({ where: { id: generation.id } });

  return NextResponse.json({ ok: true });
}
