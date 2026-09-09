import { prisma } from "@/lib/prisma";
import { FREE_ALLOWANCE_CREDITS } from "@/lib/payments/catalog";
import {
  InsufficientCreditsError,
  type TransactionType,
  type Wallet,
  type WalletTier,
} from "@/lib/payments/types";

export async function getOrCreateWallet(userId: string): Promise<Wallet> {
  const wallet = await prisma.wallet.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
  return {
    userId: wallet.userId,
    tier: wallet.tier as WalletTier,
    availableCredits: wallet.availableCredits,
    lifetimeGrantedCredits: wallet.lifetimeGrantedCredits,
    lifetimeSpentCredits: wallet.lifetimeSpentCredits,
    lastAllowanceMonth: wallet.lastAllowanceMonth,
  };
}

function monthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Grants the monthly free allowance once per calendar month. No-op if the
 * allowance for the current month was already claimed.
 */
export async function ensureFreeAllowance(userId: string, amount = FREE_ALLOWANCE_CREDITS): Promise<number> {
  const key = monthKey();
  let granted = 0;

  await prisma.$transaction(async (tx) => {
    await tx.wallet.upsert({ where: { userId }, update: {}, create: { userId } });

    const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });

    if (wallet.lastAllowanceMonth === key) return;

    await tx.wallet.update({
      where: { userId },
      data: {
        availableCredits: { increment: amount },
        lifetimeGrantedCredits: { increment: amount },
        lastAllowanceMonth: key,
      },
    });

    await tx.transaction.create({
      data: {
        userId,
        type: "allowance",
        provider: "internal",
        amountCredits: amount,
        status: "completed",
        completedAt: new Date(),
        metadata: { month: key },
      },
    });

    granted = amount;
  });

  return granted;
}

/**
 * Credits a wallet atomically. Idempotent when providerRef is provided: a
 * second call with the same providerRef is a no-op.
 */
export async function creditCredits(params: {
  userId: string;
  amount: number;
  type: TransactionType;
  provider?: string;
  providerRef?: string;
  amountUsdCents?: number;
  amountNgnKobo?: number;
  metadata?: Record<string, unknown>;
}): Promise<boolean> {
  if (params.amount <= 0) return false;

  return prisma.$transaction(async (tx) => {
    await tx.wallet.upsert({ where: { userId: params.userId }, update: {}, create: { userId: params.userId } });

    if (params.providerRef) {
      const existing = await tx.transaction.findUnique({ where: { providerRef: params.providerRef } });
      if (existing) return false; // already processed
    }

    await tx.wallet.update({
      where: { userId: params.userId },
      data: {
        availableCredits: { increment: params.amount },
        lifetimeGrantedCredits: { increment: params.amount },
      },
    });

    await tx.transaction.create({
      data: {
        userId: params.userId,
        type: params.type,
        provider: params.provider ?? "internal",
        providerRef: params.providerRef,
        amountCredits: params.amount,
        amountUsdCents: params.amountUsdCents,
        amountNgnKobo: params.amountNgnKobo,
        status: "completed",
        completedAt: new Date(),
        metadata: (params.metadata as object) ?? undefined,
      },
    });

    return true;
  });
}

/**
 * Debits a wallet atomically, refusing to go negative.
 * Throws InsufficientCreditsError when the balance is too low.
 */
export async function debitCredits(
  userId: string,
  amount: number,
  type: TransactionType,
  metadata?: Record<string, unknown>
): Promise<boolean> {
  if (amount <= 0) return false;

  return prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.upsert({ where: { userId }, update: {}, create: { userId } });

    if (wallet.availableCredits < amount) {
      throw new InsufficientCreditsError(amount, wallet.availableCredits);
    }

    await tx.wallet.update({
      where: { userId },
      data: {
        availableCredits: { decrement: amount },
        lifetimeSpentCredits: { increment: amount },
      },
    });

    await tx.transaction.create({
      data: {
        userId,
        type,
        provider: "internal",
        amountCredits: -amount,
        status: "completed",
        completedAt: new Date(),
        metadata: metadata as object,
      },
    });

    return true;
  });
}

/**
 * Completes a pending topup transaction (created at checkout time) and credits
 * the wallet. Idempotent: returns false when the reference is unknown or the
 * transaction was already completed.
 */
export async function completePendingTopup(reference: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const txRow = await tx.transaction.findUnique({ where: { providerRef: reference } });
    if (!txRow || txRow.type !== "topup" || txRow.status === "completed" || txRow.amountCredits <= 0) {
      return false;
    }

    await tx.wallet.upsert({
      where: { userId: txRow.userId },
      update: {},
      create: { userId: txRow.userId },
    });

    await tx.wallet.update({
      where: { userId: txRow.userId },
      data: {
        availableCredits: { increment: txRow.amountCredits },
        lifetimeGrantedCredits: { increment: txRow.amountCredits },
      },
    });

    await tx.transaction.update({
      where: { id: txRow.id },
      data: { status: "completed", completedAt: new Date() },
    });

    return true;
  });
}

/** Sets the tier (free/paid). Paid is normally set after a successful purchase. */
export async function setTier(userId: string, tier: WalletTier): Promise<void> {
  await prisma.wallet.upsert({
    where: { userId },
    update: { tier },
    create: { userId, tier },
  });
}

export type WalletSummary = {
  wallet: Wallet;
  transactions: Array<{
    id: string;
    type: string;
    provider: string;
    amountCredits: number;
    amountUsdCents: number | null;
    amountNgnKobo: number | null;
    status: string;
    createdAt: Date;
    metadata: unknown;
  }>;
};

export async function getWalletSummary(userId: string): Promise<WalletSummary> {
  const wallet = await getOrCreateWallet(userId);
  const transactions = await prisma.transaction.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return {
    wallet,
    transactions: transactions.map((t) => ({
      id: t.id,
      type: t.type,
      provider: t.provider,
      amountCredits: t.amountCredits,
      amountUsdCents: t.amountUsdCents,
      amountNgnKobo: t.amountNgnKobo,
      status: t.status,
      createdAt: t.createdAt,
      metadata: t.metadata,
    })),
  };
}