import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchDreamfaceCredits, maskApiKey } from "@/lib/dreamface";

export const runtime = "nodejs";

export async function GET() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const profile = await prisma.user.findUnique({ where: { id: user.id }, select: { dreamfaceApiKey: true } });
  const userKey = profile?.dreamfaceApiKey?.trim() || null;
  const envKey = process.env.DREAMFACE_API_KEY?.trim() || process.env.DREAMAPI_API_KEY?.trim() || null;
  const effectiveKey = userKey || envKey;
  const hasKey = Boolean(effectiveKey);
  const maskedKey = effectiveKey ? maskApiKey(effectiveKey) : null;
  const source: "user" | "env" | "none" = userKey ? "user" : envKey ? "env" : "none";

  if (!effectiveKey) {
    return NextResponse.json({ credits: null, hasKey: false, maskedKey: null, source }, { status: 200 });
  }

  const credits = await fetchDreamfaceCredits(effectiveKey);
  return NextResponse.json({ credits, hasKey, maskedKey, source }, { status: 200 });
}
