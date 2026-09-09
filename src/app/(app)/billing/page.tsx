import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { ensureFreeAllowance, getWalletSummary } from "@/lib/payments/credits";
import { CREDIT_PACKAGES, creditsGrantedBy, SUBSCRIPTION_PLANS } from "@/lib/payments/catalog";
import { getActiveSubscription, listPayoutData } from "@/lib/payments/operations";
import { BillingClient, type PackageCard, type SubscriptionPlanCard } from "@/components/billing/billing-client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Billing — Klassiq-Klones" };

export default async function BillingPage() {
  const user = await auth();

  const granted = await ensureFreeAllowance(user.id);
  const [summary, activeSub, payoutData] = await Promise.all([
    getWalletSummary(user.id),
    getActiveSubscription(user.id),
    listPayoutData(user.id),
  ]);

  const packages: PackageCard[] = CREDIT_PACKAGES.map((p) => ({
    id: p.id,
    name: p.name,
    usdCents: p.usdCents,
    ngnKobo: p.ngnKobo,
    credits: p.credits,
    bonusPercent: p.bonusPercent,
    totalCredits: creditsGrantedBy(p),
    popularity: p.popularity ?? null,
  }));

  const subPlans: SubscriptionPlanCard[] = SUBSCRIPTION_PLANS.map((p) => ({
    id: p.id,
    name: p.name,
    usdCents: p.usdCents,
    ngnKobo: p.ngnKobo,
    monthlyCredits: p.monthlyCredits,
    unlimited: p.unlimited,
    featured: p.featured ?? false,
  }));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Billing</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Manage your plan, top up credits, subscribe, and withdraw earnings.
        </p>
      </div>

      <BillingClient
        initialWallet={{ ...summary.wallet, lastAllowanceMonth: summary.wallet.lastAllowanceMonth }}
        initialTransactions={summary.transactions.map((t) => ({
          id: t.id,
          type: t.type,
          provider: t.provider,
          amountCredits: t.amountCredits,
          amountUsdCents: t.amountUsdCents,
          amountNgnKobo: t.amountNgnKobo,
          status: t.status,
          createdAt: t.createdAt.toISOString(),
        }))}
        packages={packages}
        subPlans={subPlans}
        initialPlan={activeSub ? { id: activeSub.id, planId: activeSub.planId, monthlyCredits: activeSub.monthlyCredits, unlimited: activeSub.unlimited, status: activeSub.status, currentPeriodEnd: activeSub.currentPeriodEnd?.toISOString() ?? null } : null}
        initialPayoutAccounts={payoutData.accounts.map((a) => ({
          id: a.id,
          bankCode: a.bankCode,
          bankName: a.bankName,
          accountNumber: a.accountNumber,
          accountName: a.accountName,
          isDefault: a.isDefault,
        }))}
        initialPayouts={payoutData.payouts.map((p) => ({
          id: p.id,
          providerRef: p.providerRef,
          amountKobo: p.amountKobo,
          amountCredits: p.amountCredits,
          status: p.status,
          createdAt: p.createdAt.toISOString(),
          bankName: p.account.bankName,
        }))}
        freeJustGranted={granted > 0}
      />
    </main>
  );
}