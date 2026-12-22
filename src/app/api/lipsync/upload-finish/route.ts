import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DreamfaceAuthError, DreamfaceApiError, finishDreamfaceUpload } from "@/lib/dreamface";

export const runtime = "nodejs";

const schema = z.object({ reqId: z.string().min(1) });

export async function POST(req: Request) {
  let authedUser;
  try {
    authedUser = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "reqId is required" }, { status: 400 });

  const profile = await prisma.user.findUnique({ where: { id: authedUser.id }, select: { dreamfaceApiKey: true } });
  const dreamfaceKey = profile?.dreamfaceApiKey?.trim() || null;

  try {
    const url = await finishDreamfaceUpload(parsed.data.reqId, dreamfaceKey);
    return NextResponse.json({ url }, { status: 200 });
  } catch (e) {
    if (e instanceof DreamfaceAuthError) return NextResponse.json({ error: e.message }, { status: 503 });
    if (e instanceof DreamfaceApiError) {
      const status = e.status && e.status >= 400 && e.status < 500 ? e.status : 502;
      return NextResponse.json({ error: e.message, code: e.code }, { status });
    }
    const message = e instanceof Error ? e.message : "Failed to finish upload";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
