import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { unlink } from "fs/promises";
import path from "path";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

export async function DELETE(_req: Request, { params }: { params: Params }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const voice = await prisma.voice.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!voice) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (voice.sampleFileName) {
    await unlink(path.join(process.cwd(), "samples", voice.sampleFileName)).catch(() => {});
  }

  await prisma.voice.delete({ where: { id: voice.id } });

  return NextResponse.json({ ok: true });
}