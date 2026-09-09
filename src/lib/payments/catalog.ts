import type { CreditPackage } from "@/lib/payments/types";

export const NGN_PER_USD = Number(process.env.KRATES_NGN_PER_USD ?? 1500);

/** Monthly free allowance granted to every user (free tier). */
export const FREE_ALLOWANCE_CREDITS = 200;

/** 1 credit = $0.01 USD. */
export const CREDITS_PER_USD = 100;

/** Min amount (in kobo) a creator can withdraw. ₦2,500. */
export const PAYOUT_MIN_KOBO = 250_000;

export type SubscriptionPlan = {
  id: string;
  name: string;
  usdCents: number;
  ngnKobo: number;
  monthlyCredits: number;
  unlimited: boolean;
  featured?: boolean;
};

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  { id: "lite", name: "Lite", usdCents: 167, ngnKobo: 0, monthlyCredits: 800, unlimited: false },
  { id: "pro", name: "Pro", usdCents: 500, ngnKobo: 0, monthlyCredits: 3000, unlimited: false, featured: true },
  { id: "studio", name: "Studio", usdCents: 1333, ngnKobo: 0, monthlyCredits: 10000, unlimited: true },
].map((p) => ({ ...p, ngnKobo: roundKobo(p.usdCents * NGN_PER_USD) }));

export function findSubscriptionPlan(id: string): SubscriptionPlan | undefined {
  return SUBSCRIPTION_PLANS.find((p) => p.id === id);
}

const CREDIT_PACKAGE_DEFS = [
  { id: "starter", name: "Starter", credits: 500, usdCents: 500, bonusPercent: 0 },
  { id: "creator", name: "Creator", credits: 1650, usdCents: 1500, bonusPercent: 10, popularity: "featured" as const },
  { id: "pro", name: "Pro", credits: 6000, usdCents: 5000, bonusPercent: 20, popularity: "best-value" as const },
  { id: "studio", name: "Studio", credits: 20000, usdCents: 15000, bonusPercent: 33, popularity: "pro" as const },
] satisfies Omit<CreditPackage, "ngnKobo">[];

export const CREDIT_PACKAGES: CreditPackage[] = CREDIT_PACKAGE_DEFS.map((p) => ({
  ...p,
  ngnKobo: roundKobo(p.usdCents * NGN_PER_USD),
}));

export function roundKobo(usdCents: number): number {
  // convert usdCents -> naira (kobo): (usdCents / 100) * NGN_PER_USD * 100
  return Math.round((usdCents * NGN_PER_USD) / 100) * 100;
}

export function findPackage(id: string): CreditPackage | undefined {
  return CREDIT_PACKAGES.find((p) => p.id === id);
}

export function creditsGrantedBy(pkg: CreditPackage): number {
  return pkg.credits + Math.round((pkg.credits * pkg.bonusPercent) / 100);
}

export function usdCentsLabel(usdCents: number): string {
  return `$${(usdCents / 100).toFixed(2)}`;
}

export function ngnLabel(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG")}`;
}