import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { getOrCreateWallet } from "@/lib/payments/credits";
import { getActiveSubscription, hasUnlimitedAccess } from "@/lib/payments/operations";

export const runtime = "nodejs";

export async function GET() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const [wallet, sub, unlimited] = await Promise.all([
    getOrCreateWallet(user.id),
    getActiveSubscription(user.id),
    hasUnlimitedAccess(user.id),
  ]);

  return NextResponse.json({
    tier: wallet.tier,
    availableCredits: wallet.availableCredits,
    plan: sub
      ? {
          id: sub.id,
          planId: sub.planId,
          monthlyCredits: sub.monthlyCredits,
          unlimited: sub.unlimited,
          currentPeriodEnd: sub.currentPeriodEnd,
          status: sub.status,
        }
      : null,
    unlimited,
  });
}