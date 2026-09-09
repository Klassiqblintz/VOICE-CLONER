import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { setTier } from "@/lib/payments/credits";
import type { WalletTier } from "@/lib/payments/types";

export const runtime = "nodejs";

const tierSchema = z.object({
  tier: z.enum(["free", "paid"]),
});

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

  const parsed = tierSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid tier" }, { status: 400 });
  }

  await setTier(user.id, parsed.data.tier as WalletTier);

  return NextResponse.json({ ok: true, tier: parsed.data.tier });
}