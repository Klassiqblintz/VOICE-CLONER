import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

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
  const preset = await prisma.preset.findFirst({
    where: { id, userId: user.id },
  });
  if (!preset) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.preset.delete({ where: { id: preset.id } });
  return NextResponse.json({ ok: true });
}