import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const apiKeySchema = z.object({
  apiKey: z
    .string()
    .max(256)
    .refine((v) => v === "" || v.trim().length > 0, "Invalid API key"),
});

export async function PATCH(req: Request) {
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

  const parsed = apiKeySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 400 });
  }

  const value = parsed.data.apiKey.trim();

  await prisma.user.update({
    where: { id: user.id },
    data: { fishApiKey: value || null },
  });

  return NextResponse.json({
    ok: true,
    hasKey: value.length > 0,
  });
}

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

  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: { fishApiKey: true },
  });

  return NextResponse.json({ hasKey: Boolean(profile?.fishApiKey) });
}