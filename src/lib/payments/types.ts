export type WalletTier = "free" | "paid";

export type Wallet = {
  userId: string;
  tier: WalletTier;
  availableCredits: number;
  lifetimeGrantedCredits: number;
  lifetimeSpentCredits: number;
  lastAllowanceMonth: string | null;
};

export type TransactionType = "topup" | "allowance" | "generation" | "refund" | "bonus" | "subscription" | "payout";
export type TransactionStatus = "pending" | "completed" | "failed" | "refunded";
export type PaymentProvider = "paystack" | "stripe" | "flutterwave" | "internal";

export type CreditPackage = {
  id: string;
  name: string;
  credits: number;
  usdCents: number;
  ngnKobo: number;
  bonusPercent: number;
  popularity?: "featured" | "best-value" | "pro";
};

export const TIER_LABELS: Record<WalletTier, string> = {
  free: "Free",
  paid: "Paid",
};

export class InsufficientCreditsError extends Error {
  constructor(required: number, available: number) {
    super(`Insufficient credits: need ${required}, have ${available}`);
    this.name = "InsufficientCreditsError";
  }
}