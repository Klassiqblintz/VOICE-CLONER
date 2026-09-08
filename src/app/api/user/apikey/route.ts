import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const apiKeySchema = z.object({
  provider: z.enum(["fish-audio", "inworld"]).default("fish-audio"),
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
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { provider, apiKey } = parsed.data;
  const value = apiKey.trim() || null;

  const data: Record<string, string | null> = {};
  if (provider === "fish-audio") data.fishApiKey = value;
  if (provider === "inworld") data.inworldApiKey = value;

  await prisma.user.update({
    where: { id: user.id },
    data,
  });

  return NextResponse.json({
    ok: true,
    hasKey: Boolean(value),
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
    select: {
      fishApiKey: true,
      inworldApiKey: true,
    },
  });

  return NextResponse.json({
    "fish-audio": { hasKey: Boolean(profile?.fishApiKey) },
    inworld: { hasKey: Boolean(profile?.inworldApiKey) },
  });
}