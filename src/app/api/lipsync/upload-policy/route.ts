import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DreamfaceAuthError, DreamfaceApiError, getUploadPolicy } from "@/lib/dreamface";

export const runtime = "nodejs";

export async function GET() {
  let authedUser;
  try {
    authedUser = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
  const profile = await prisma.user.findUnique({ where: { id: authedUser.id }, select: { dreamfaceApiKey: true } });
  const dreamfaceKey = profile?.dreamfaceApiKey?.trim() || null;
  try {
    const policy = await getUploadPolicy(dreamfaceKey);
    return NextResponse.json(policy, { status: 200 });
  } catch (e) {
    if (e instanceof DreamfaceAuthError) return NextResponse.json({ error: e.message }, { status: 503 });
    if (e instanceof DreamfaceApiError) {
      const status = e.status && e.status >= 400 && e.status < 500 ? e.status : 502;
      return NextResponse.json({ error: e.message, code: e.code }, { status });
    }
    const message = e instanceof Error ? e.message : "Failed to get upload policy";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
