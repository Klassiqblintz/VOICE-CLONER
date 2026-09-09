import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { isPaystackConfigured, paystackListBanks } from "@/lib/payments/paystack";

export const runtime = "nodejs";

export async function GET() {
  try {
    await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  if (!isPaystackConfigured()) {
    return NextResponse.json({ banks: [], configured: false });
  }

  const banks = await paystackListBanks();
  return NextResponse.json({
    configured: true,
    banks: banks
      .filter((b) => b.active)
      .map((b) => ({ code: b.code, name: b.name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  });
}