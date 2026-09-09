import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { ensureFreeAllowance, getWalletSummary } from "@/lib/payments/credits";
import { FREE_ALLOWANCE_CREDITS } from "@/lib/payments/catalog";
import { getActiveSubscription, listPayoutData } from "@/lib/payments/operations";

export const runtime = "nodejs";

export async function GET() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const granted = await ensureFreeAllowance(user.id);
  const [summary, activeSub, payoutData] = await Promise.all([
    getWalletSummary(user.id),
    getActiveSubscription(user.id),
    listPayoutData(user.id),
  ]);

  return NextResponse.json({
    wallet: summary.wallet,
    transactions: summary.transactions,
    freeAllowance: {
      amount: FREE_ALLOWANCE_CREDITS,
      justGranted: granted > 0,
    },
    plan: activeSub
      ? {
          id: activeSub.id,
          planId: activeSub.planId,
          monthlyCredits: activeSub.monthlyCredits,
          unlimited: activeSub.unlimited,
          currentPeriodEnd: activeSub.currentPeriodEnd,
          status: activeSub.status,
        }
      : null,
    payoutAccounts: payoutData.accounts,
    payouts: payoutData.payouts,
  });
}