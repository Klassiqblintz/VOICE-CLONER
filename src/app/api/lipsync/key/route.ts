import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { maskApiKey, validateDreamfaceKey } from "@/lib/dreamface";

export const runtime = "nodejs";

const schema = z.object({
  apiKey: z.string().max(256).refine((v) => v === "" || v.trim().length >= 10, "Invalid API key"),
});

export async function GET() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
  const profile = await prisma.user.findUnique({ where: { id: user.id }, select: { dreamfaceApiKey: true } });
  const key = profile?.dreamfaceApiKey?.trim() || "";
  return NextResponse.json({ hasKey: Boolean(key), maskedKey: key ? maskApiKey(key) : null });
}

export async function PATCH(req: Request) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid API key" }, { status: 400 });

  const raw = parsed.data.apiKey.trim();

  if (raw === "") {
    await prisma.user.update({ where: { id: user.id }, data: { dreamfaceApiKey: null } });
    return NextResponse.json({ ok: true, hasKey: false, maskedKey: null, credits: null });
  }

  const result = await validateDreamfaceKey(raw);
  if (!result.valid) {
    return NextResponse.json({ error: result.error || "Key validation failed" }, { status: 400 });
  }

  await prisma.user.update({ where: { id: user.id }, data: { dreamfaceApiKey: raw } });

  return NextResponse.json({
    ok: true,
    hasKey: true,
    maskedKey: maskApiKey(raw),
    credits: result.credits ?? null,
  });
}
