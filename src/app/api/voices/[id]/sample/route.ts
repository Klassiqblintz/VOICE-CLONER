import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSampleUrl } from "@/lib/storage";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

export async function GET(_req: Request, { params }: { params: Params }) {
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

  const voice = await prisma.voice.findFirst({
    where: { id, userId: user.id },
  });
  if (!voice?.samplePath) {
    return NextResponse.json({ error: "Voice not found" }, { status: 404 });
  }

  const url = await getSampleUrl(voice.samplePath);
  if (!url) {
    return NextResponse.json({ error: "Sample unavailable" }, { status: 404 });
  }

  return NextResponse.redirect(url);
}