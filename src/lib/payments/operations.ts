import { prisma } from "@/lib/prisma";
import { creditCredits, debitCredits, setTier } from "@/lib/payments/credits";
import {
  paystackCreatePlan,
  paystackInitiateTransfer,
  paystackResolveAccount,
} from "@/lib/payments/paystack";
import type { PayoutAccount } from "@/generated/prisma/client";
import type { SubscriptionPlan } from "@/lib/payments/catalog";

const ACTIVE_SUBSCRIPTION_STATUSES = ["active", "attention", "non-renewing"];

export async function getActiveSubscription(userId: string) {
  return prisma.subscription.findFirst({
    where: { userId, status: { in: ACTIVE_SUBSCRIPTION_STATUSES } },
    orderBy: { createdAt: "desc" },
  });
}

export async function hasUnlimitedAccess(userId: string): Promise<boolean> {
  const sub = await getActiveSubscription(userId);
  return Boolean(sub?.unlimited);
}

/**
 * Creates (or fetches a cached) Paystack monthly plan for our catalog plan.
 * The Paystack plan_code is stored in the Setting KV table.
 */
export async function getOrCreatePaystackPlan(plan: SubscriptionPlan): Promise<string> {
  const key = `paystack_plan:${plan.id}`;
  const cached = await prisma.setting.findUnique({ where: { key } });
  if (cached?.value) return cached.value;

  const created = await paystackCreatePlan({
    name: `Klassiq-Klones ${plan.name}`,
    amountKobo: plan.ngnKobo,
    interval: "monthly",
    description: `${plan.monthlyCredits.toLocaleString("en-US")} credits every month`,
  });

  await prisma.setting.upsert({
    where: { key },
    update: { value: created.plan_code },
    create: { key, value: created.plan_code },
  });

  return created.plan_code;
}

/**
 * Grants a subscription cycle's credits. Idempotent per charge reference, so
 * duplicate webhook deliveries never double-credit.
 */
export async function grantSubscriptionCycle(params: {
  userId: string;
  plan: SubscriptionPlan;
  chargeReference: string;
  ngnKobo: number;
}): Promise<boolean> {
  await setTier(params.userId, "paid");

  const ok = await creditCredits({
    userId: params.userId,
    amount: params.plan.monthlyCredits,
    type: "subscription",
    provider: "paystack",
    providerRef: params.chargeReference,
    amountNgnKobo: params.ngnKobo,
    metadata: { planId: params.plan.id },
  });

  if (!ok) return false;

  const now = new Date();
  await prisma.subscription.updateMany({
    where: { userId: params.userId, planId: params.plan.id },
    data: {
      currentPeriodStart: now,
      currentPeriodEnd: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
    },
  });
  return true;
}

export type ResolvedBankAccount = {
  bankCode: string;
  accountNumber: string;
  accountName: string;
};

export async function resolvePayoutAccount(
  bankCode: string,
  accountNumber: string
): Promise<ResolvedBankAccount> {
  const resolved = await paystackResolveAccount(bankCode, accountNumber);
  return {
    bankCode: resolved.bankCode,
    accountNumber: resolved.accountNumber,
    accountName: resolved.accountName,
  };
}

/**
 * Creates a payout: resolves/debits the wallet, initiates the Paystack
 * transfer, and records the Payout row. Refunds credits if transfer
 * initiation fails so credits are never lost.
 */
export async function createPayout(params: {
  userId: string;
  account: PayoutAccount;
  amountKobo: number;
  credits: number;
  reference: string;
}): Promise<{ status: string; transferCode: string }> {
  await debitCredits(params.userId, params.credits, "payout", {
    accountId: params.account.id,
    amountKobo: params.amountKobo,
  });

  let transfer;
  try {
    transfer = await paystackInitiateTransfer({
      amountKobo: params.amountKobo,
      recipientCode: params.account.providerRef,
      reference: params.reference,
      reason: `Klassiq-Klones payout → ${params.account.accountName}`,
    });
  } catch (e) {
    await creditCredits({
      userId: params.userId,
      amount: params.credits,
      type: "refund",
      provider: "paystack",
      providerRef: `refund_${params.reference}`,
      metadata: { accountId: params.account.id, amountKobo: params.amountKobo, reason: "payout_failed" },
    });
    throw e;
  }

  await prisma.payout.create({
    data: {
      userId: params.userId,
      provider: "paystack",
      providerRef: params.reference,
      accountId: params.account.id,
      amountKobo: params.amountKobo,
      amountCredits: params.credits,
      status: transfer.status === "success" ? "success" : "pending",
      completedAt: transfer.status === "success" ? new Date() : null,
    },
  });

  return { status: transfer.status === "success" ? "success" : "pending", transferCode: transfer.transfer_code ?? "" };
}

/** Refunds credits for a failed/reversed payout. Idempotent. */
export async function refundPayout(reference: string, status: "failed" | "reversed", message: string): Promise<void> {
  const payout = await prisma.payout.findUnique({ where: { providerRef: reference } });
  if (!payout || payout.status === "failed" || payout.status === "reversed") return;

  if (payout.status !== "success") {
    await creditCredits({
      userId: payout.userId,
      amount: payout.amountCredits,
      type: "refund",
      provider: "paystack",
      providerRef: `refund_${reference}`,
      metadata: { payoutId: payout.id, reason: message },
    });
  }

  await prisma.payout.update({
    where: { id: payout.id },
    data: {
      status,
      failureReason: message,
      completedAt: new Date(),
    },
  });
}

export async function listPayoutData(userId: string) {
  const [accounts, payouts] = await Promise.all([
    prisma.payoutAccount.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
    prisma.payout.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { account: { select: { bankName: true, accountName: true } } },
    }),
  ]);
  return { accounts, payouts };
}