"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Banknote,
  Coins,
  CreditCard,
  LoaderCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/store/toast";

export type PackageCard = {
  id: string;
  name: string;
  usdCents: number;
  ngnKobo: number;
  credits: number;
  bonusPercent: number;
  totalCredits: number;
  popularity: "featured" | "best-value" | "pro" | null;
};

export type SubscriptionPlanCard = {
  id: string;
  name: string;
  usdCents: number;
  ngnKobo: number;
  monthlyCredits: number;
  unlimited: boolean;
  featured: boolean;
};

type TxRow = {
  id: string;
  type: string;
  provider: string;
  amountCredits: number;
  amountUsdCents: number | null;
  amountNgnKobo: number | null;
  status: string;
  createdAt: string;
};

type WalletState = {
  userId: string;
  tier: "free" | "paid";
  availableCredits: number;
  lifetimeGrantedCredits: number;
  lifetimeSpentCredits: number;
  lastAllowanceMonth: string | null;
};

type ActivePlan = {
  id: string;
  planId: string | null;
  monthlyCredits: number;
  unlimited: boolean;
  status: string;
  currentPeriodEnd: string | null;
};

type PayoutAccountCard = {
  id: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  isDefault: boolean;
};

type PayoutCard = {
  id: string;
  providerRef: string;
  amountKobo: number;
  amountCredits: number;
  status: string;
  createdAt: string;
  bankName: string;
};

const TX_LABELS: Record<string, string> = {
  topup: "Credit purchase",
  allowance: "Monthly free credit",
  generation: "Generation",
  refund: "Refund",
  bonus: "Bonus",
  subscription: "Subscription credit",
  payout: "Payout",
};

const PAYOUT_STATUS: Record<string, { label: string; variant: "success" | "warning" | "destructive" | "secondary" }> = {
  pending: { label: "Pending", variant: "warning" },
  processing: { label: "Processing", variant: "warning" },
  success: { label: "Paid", variant: "success" },
  failed: { label: "Failed", variant: "destructive" },
  reversed: { label: "Reversed", variant: "destructive" },
};

function formatCredits(n: number): string {
  return n.toLocaleString("en-US");
}

function formatCurrency(cents: number | null, kobo: number | null): string {
  if (kobo != null) return `₦${(kobo / 100).toLocaleString("en-NG")}`;
  if (cents != null) return `$${(cents / 100).toFixed(2)}`;
  return "—";
}

function formatKobo(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG")}`;
}

export function BillingClient({
  initialWallet,
  initialTransactions,
  packages,
  subPlans,
  initialPlan,
  initialPayoutAccounts,
  initialPayouts,
  freeJustGranted,
}: {
  initialWallet: WalletState;
  initialTransactions: TxRow[];
  packages: PackageCard[];
  subPlans: SubscriptionPlanCard[];
  initialPlan: ActivePlan | null;
  initialPayoutAccounts: PayoutAccountCard[];
  initialPayouts: PayoutCard[];
  freeJustGranted: boolean;
}) {
  const searchParams = useSearchParams();
  const [wallet, setWallet] = useState(initialWallet);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [plan, setPlan] = useState<ActivePlan | null>(initialPlan);
  const [payoutAccounts, setPayoutAccounts] = useState(initialPayoutAccounts);
  const [payouts, setPayouts] = useState(initialPayouts);
  const [tierBusy, setTierBusy] = useState<string | null>(null);
  const [buying, setBuying] = useState<string | null>(null);
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [cancellingPlan, setCancellingPlan] = useState(false);

  const [banks, setBanks] = useState<{ code: string; name: string }[]>([]);
  const [payoutInfo, setPayoutInfo] = useState<{ configured: boolean; minKobo: number; ngnPerUsd: number }>({
    configured: false,
    minKobo: 0,
    ngnPerUsd: 1500,
  });

  // Add-account form
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [resolving, setResolving] = useState(false);

  // Withdraw form
  const [withdrawAccountId, setWithdrawAccountId] = useState("");
  const [withdrawNaira, setWithdrawNaira] = useState("");
  const [withdrawing, setWithdrawing] = useState(false);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/wallet", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      wallet: WalletState;
      transactions: TxRow[];
      plan: ActivePlan | null;
      payoutAccounts: PayoutAccountCard[];
      payouts: PayoutCard[];
    };
    setWallet(data.wallet);
    setTransactions(data.transactions);
    setPlan(data.plan);
    setPayoutAccounts(data.payoutAccounts);
    setPayouts(data.payouts);
  }, []);

  useEffect(() => {
    if (freeJustGranted) {
      toast(`Welcome! ${formatCredits(wallet.availableCredits)} free credits have been added.`, "success");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const paid = searchParams.get("paid");
    const subscribed = searchParams.get("subscribed");
    if (paid === "1" || subscribed === "1") {
      const timer = setTimeout(() => {
        refresh().then(() => toast(paid === "1" ? "Payment received — credits added." : "Subscription active.", "success"));
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [searchParams, refresh]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [bankRes, payoutRes] = await Promise.all([
        fetch("/api/payments/banks", { cache: "no-store" }).catch(() => null),
        fetch("/api/payments/payouts", { cache: "no-store" }).catch(() => null),
      ]);
      if (cancelled) return;
      if (bankRes) {
        const b = (await bankRes.json().catch(() => null)) as { banks?: { code: string; name: string }[] } | null;
        if (b?.banks) setBanks(b.banks);
      }
      if (payoutRes) {
        const p = (await payoutRes.json().catch(() => null)) as {
          configured?: boolean;
          minKobo?: number;
          ngnPerUsd?: number;
          accounts?: PayoutAccountCard[];
          payouts?: PayoutCard[];
        } | null;
        if (p) {
          setPayoutInfo({
            configured: Boolean(p.configured),
            minKobo: p.minKobo ?? 0,
            ngnPerUsd: p.ngnPerUsd ?? 1500,
          });
          const accounts = p.accounts as PayoutAccountCard[] | undefined;
          const payoutsList = p.payouts as PayoutCard[] | undefined;
          if (accounts) setPayoutAccounts(accounts);
          if (payoutsList) setPayouts(payoutsList);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggleTier(tier: "free" | "paid") {
    if (tier === wallet.tier) return;
    setTierBusy(tier);
    try {
      const res = await fetch("/api/wallet/tier", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Failed to switch plan");
      }
      setWallet((w) => ({ ...w, tier }));
      toast(`Switched to ${tier === "free" ? "Free" : "Paid"} plan.`, "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to switch plan", "error");
    } finally {
      setTierBusy(null);
    }
  }

  async function buy(pkg: PackageCard) {
    setBuying(pkg.id);
    try {
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId: pkg.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error ?? "Payment is not available right now");
      }
      if (!data?.authorizationUrl) {
        throw new Error("Payment checkout could not be started");
      }
      window.location.assign(data.authorizationUrl);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Payment is not available right now", "error");
      setBuying(null);
    }
  }

  async function subscribe(planId: string) {
    setSubscribing(planId);
    try {
      const res = await fetch("/api/payments/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error ?? "Subscriptions are not available right now");
      }
      if (!data?.authorizationUrl) {
        throw new Error("Subscription checkout could not be started");
      }
      window.location.assign(data.authorizationUrl);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Subscriptions are not available right now", "error");
      setSubscribing(null);
    }
  }

  async function cancelPlan() {
    if (!plan) return;
    setCancellingPlan(true);
    try {
      const res = await fetch("/api/payments/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId: plan.id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Could not cancel subscription");
      }
      toast("Subscription cancelled.", "success");
      setPlan(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not cancel subscription", "error");
    } finally {
      setCancellingPlan(false);
    }
  }

  async function addPayoutAccount() {
    if (!bankCode || !/^\d{10}$/.test(accountNumber)) {
      toast("Choose a bank and enter a valid 10-digit account number.", "error");
      return;
    }
    setResolving(true);
    try {
      const res = await fetch("/api/payments/payouts/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bankCode, accountNumber }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error ?? "Could not add payout account");
      }
      const account = data.account as PayoutAccountCard | undefined;
      if (account) {
        setPayoutAccounts((prev) => (prev.some((a) => a.id === account.id) ? prev : [...prev, account]));
        setWithdrawAccountId(account.id);
      }
      setShowAddAccount(false);
      setAccountNumber("");
      toast("Bank account added for payouts.", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not add payout account", "error");
    } finally {
      setResolving(false);
    }
  }

  const withdrawCredits = useMemo(() => {
    const naira = Number(withdrawNaira);
    if (!Number.isFinite(naira) || naira <= 0) return 0;
    return Math.ceil((naira * 100) / payoutInfo.ngnPerUsd);
  }, [withdrawNaira, payoutInfo.ngnPerUsd]);

  async function withdraw() {
    const naira = Number(withdrawNaira);
    if (!Number.isFinite(naira) || naira <= 0) {
      toast("Enter an amount to withdraw.", "error");
      return;
    }
    if (!withdrawAccountId) {
      toast("Select a payout account.", "error");
      return;
    }
    const kobo = Math.round(naira * 100);
    if (payoutInfo.minKobo > 0 && kobo < payoutInfo.minKobo) {
      toast(`Minimum payout is ${formatKobo(payoutInfo.minKobo)}.`, "error");
      return;
    }
    if (withdrawCredits > wallet.availableCredits) {
      toast("Not enough credits to cover this payout.", "error");
      return;
    }
    setWithdrawing(true);
    try {
      const res = await fetch("/api/payments/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: withdrawAccountId, amountKobo: kobo }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error ?? "Payout could not be started");
      }
      toast(`Payout of ${formatKobo(kobo)} sent — you'll be notified once it arrives.`, "success");
      setWithdrawNaira("");
      await refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Payout could not be started", "error");
    } finally {
      setWithdrawing(false);
    }
  }

  const activePlanDef = plan?.planId ? subPlans.find((p) => p.id === plan.planId) : null;

  return (
    <div className="space-y-10">
      {/* Tier toggle */}
      <div className="grid gap-4 sm:grid-cols-2">
        <PlanCard
          active={wallet.tier === "free"}
          busy={tierBusy === "free"}
          title="Free"
          icon={<Zap className="h-5 w-5" />}
          onClick={() => toggleTier("free")}
        >
          <>
            <p className="text-3xl font-bold">{formatCredits(wallet.availableCredits)}</p>
            <p className="text-sm text-muted-foreground">credits available</p>
          </>
        </PlanCard>

        <PlanCard
          active={wallet.tier === "paid"}
          busy={tierBusy === "paid"}
          title="Paid"
          icon={<Sparkles className="h-5 w-5" />}
          badge={plan ? activePlanDef?.name ?? "Active" : "Unlocks with purchase"}
          onClick={() => toggleTier("paid")}
        >
          <p className="text-3xl font-bold">{plan ? "Active" : "Pay as you go"}</p>
          <p className="text-sm text-muted-foreground">
            {plan ? `Renews ${plan.currentPeriodEnd ? new Date(plan.currentPeriodEnd).toLocaleDateString("en-NG") : "monthly"}` : "One-time top-ups, no subscription"}
          </p>
        </PlanCard>
      </div>

      {/* Balance + trust */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="glass-card rounded-2xl p-5 md:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Coins className="h-4 w-4" />
              Wallet balance
            </div>
            <Badge variant={wallet.tier === "paid" ? "success" : "secondary"}>
              {wallet.tier === "paid" ? "Paid plan" : "Free plan"}
            </Badge>
          </div>
          <p className="mt-3 text-4xl font-bold">{formatCredits(wallet.availableCredits)}</p>
          <p className="text-sm text-muted-foreground">credits remaining</p>
          <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
            <span>Granted: {formatCredits(wallet.lifetimeGrantedCredits)}</span>
            <span>Spent: {formatCredits(wallet.lifetimeSpentCredits)}</span>
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4" />
            Secure checkout
          </div>
          <p className="mt-3 text-sm text-foreground">Paystack securely processes card, bank transfer, USSD and mobile money payments in Naira.</p>
          <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
            <CreditCard className="h-3.5 w-3.5" />
            Cards · Transfer · USSD · Mobile money
          </p>
        </div>
      </div>

      {/* Top-up packages */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">Top up credits</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {packages.map((pkg) => {
            const featured = pkg.popularity === "featured";
            const bestValue = pkg.popularity === "best-value";
            return (
              <div
                key={pkg.id}
                className={cn(
                  "relative flex flex-col rounded-2xl border p-5 transition-colors",
                  featured ? "border-foreground/20 bg-foreground text-background" : "bg-card border-border hover:border-foreground/30"
                )}
              >
                {featured && (
                  <Badge className="absolute -top-2.5 right-4 bg-foreground text-background">
                    <Sparkles className="h-3 w-3" /> Popular
                  </Badge>
                )}
                {bestValue && (
                  <Badge variant="success" className="absolute -top-2.5 right-4">
                    Best value
                  </Badge>
                )}
                <h3 className="text-sm font-semibold">{pkg.name}</h3>
                <p className={cn("mt-2 text-3xl font-bold", featured && "text-background")}>
                  {pkg.totalCredits.toLocaleString("en-US")}
                </p>
                <p className={cn("text-sm", featured ? "text-background/70" : "text-muted-foreground")}>
                  credits {pkg.bonusPercent > 0 && <>· +{pkg.bonusPercent}% bonus</>}
                </p>
                <div className="mt-4 space-y-0.5 text-sm">
                  <p className={cn("font-medium", featured && "text-background")}>
                    {(pkg.usdCents / 100).toFixed(2)}
                    <span className="text-xs opacity-70"> USD</span>
                  </p>
                  <p className={cn("text-xs", featured ? "text-background/70" : "text-muted-foreground")}>
                    {formatCurrency(null, pkg.ngnKobo)}
                  </p>
                </div>
                <Button
                  variant={featured ? "default" : "accent"}
                  className="mt-5 w-full"
                  onClick={() => buy(pkg)}
                  disabled={buying === pkg.id}
                  loading={buying === pkg.id}
                >
                  {buying === pkg.id ? "Starting…" : "Buy credits"}
                </Button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Subscriptions */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Subscribe monthly</h2>
          <Badge variant="success">Credits auto-refresh</Badge>
        </div>

        {plan && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-600/25 bg-emerald-500/10 p-4">
            <div>
              <p className="text-sm font-semibold">
                {activePlanDef?.name ?? "Subscription"} active
                {plan.unlimited && <Badge variant="success" className="ml-2">Unlimited generations</Badge>}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatCredits(plan.monthlyCredits)} credits/month
                {plan.currentPeriodEnd && ` · next renewal ${new Date(plan.currentPeriodEnd).toLocaleDateString("en-NG")}`}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={cancelPlan} disabled={cancellingPlan} loading={cancellingPlan}>
              Cancel subscription
            </Button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          {subPlans.map((sp) => {
            const isCurrent = plan?.planId === sp.id;
            return (
              <div
                key={sp.id}
                className={cn(
                  "relative flex flex-col rounded-2xl border p-5 transition-colors",
                  sp.featured ? "border-foreground/20 bg-foreground text-background" : "bg-card border-border hover:border-foreground/30"
                )}
              >
                {sp.featured && (
                  <Badge className="absolute -top-2.5 right-4 bg-foreground text-background">
                    <Sparkles className="h-3 w-3" /> Popular
                  </Badge>
                )}
                <h3 className="text-sm font-semibold">{sp.name}</h3>
                <p className={cn("mt-2 text-3xl font-bold", sp.featured && "text-background")}>
                  {sp.monthlyCredits.toLocaleString("en-US")}
                </p>
                <p className={cn("text-sm", sp.featured ? "text-background/70" : "text-muted-foreground")}>
                  credits / month
                </p>
                {sp.unlimited && (
                  <p className="mt-2 text-xs font-medium text-emerald-600">+ unlimited generations</p>
                )}
                <div className="mt-4 space-y-0.5 text-sm">
                  <p className={cn("font-medium", sp.featured && "text-background")}>
                    {(sp.usdCents / 100).toFixed(2)}
                    <span className="text-xs opacity-70"> USD</span>
                  </p>
                  <p className={cn("text-xs", sp.featured ? "text-background/70" : "text-muted-foreground")}>
                    {formatCurrency(null, sp.ngnKobo)}
                    <span className="opacity-70"> / month</span>
                  </p>
                </div>
                <Button
                  variant={sp.featured ? "default" : "brand"}
                  className="mt-5 w-full"
                  onClick={() => subscribe(sp.id)}
                  disabled={subscribing === sp.id || isCurrent}
                  loading={subscribing === sp.id}
                >
                  {isCurrent ? "Current plan" : subscribing === sp.id ? "Starting…" : "Subscribe"}
                </Button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Payouts */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Payouts</h2>
          <Badge variant={payoutInfo.configured ? "success" : "secondary"}>
            {payoutInfo.configured ? "Ready" : "Awaiting keys"}
          </Badge>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Withdraw */}
          <div className="glass-card rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Banknote className="h-4 w-4" />
              Withdraw to bank
            </div>

            {payoutAccounts.length === 0 ? (
              <div>
                <p className="text-sm text-muted-foreground">Add a bank account to start withdrawing.</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => setShowAddAccount(true)}
                  disabled={!payoutInfo.configured}
                >
                  <Plus className="h-4 w-4" /> Add bank account
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="block text-xs text-muted-foreground">Payout account</label>
                <select
                  value={withdrawAccountId}
                  onChange={(e) => setWithdrawAccountId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
                >
                  {payoutAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.bankName} ·•• {a.accountNumber.slice(-4)} ({a.accountName})
                    </option>
                  ))}
                </select>
                <div>
                  <label className="block text-xs text-muted-foreground">Amount (₦)</label>
                  <input
                    type="number"
                    min={0}
                    value={withdrawNaira}
                    onChange={(e) => setWithdrawNaira(e.target.value)}
                    placeholder={payoutInfo.minKobo ? `Min ₦${(payoutInfo.minKobo / 100).toLocaleString("en-NG")}` : "Amount in naira"}
                    className="mt-1 h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
                  />
                </div>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Wallet className="h-3.5 w-3.5" />
                  Costs {formatCredits(withdrawCredits)} credits · balance {formatCredits(wallet.availableCredits)}
                </p>
                <Button
                  variant="brand"
                  className="w-full"
                  onClick={withdraw}
                  disabled={withdrawing || !payoutInfo.configured}
                  loading={withdrawing}
                >
                  {withdrawing ? "Sending…" : "Withdraw"}
                </Button>
              </div>
            )}
          </div>

          {/* Account list + adding */}
          <div className="glass-card rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-medium">Bank accounts</p>
              <Button variant="ghost" size="sm" onClick={() => setShowAddAccount((v) => !v)} disabled={!payoutInfo.configured}>
                {showAddAccount ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {showAddAccount ? "Close" : "Add"}
              </Button>
            </div>

            {showAddAccount && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-muted-foreground">Bank</label>
                  <select
                    value={bankCode}
                    onChange={(e) => setBankCode(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
                  >
                    <option value="">Select bank</option>
                    {banks.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground">Account number</label>
                  <input
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="10-digit account number"
                    inputMode="numeric"
                    className="mt-1 h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
                  />
                </div>
                <Button
                  variant="accent"
                  className="w-full"
                  onClick={addPayoutAccount}
                  disabled={resolving}
                  loading={resolving}
                >
                  {resolving ? "Verifying…" : "Verify & add"}
                </Button>
              </div>
            )}

            {payoutAccounts.length === 0 && !showAddAccount ? (
              <p className="mt-2 text-sm text-muted-foreground">No payout accounts yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {payoutAccounts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-sm">
                    <span>
                      {a.bankName} ·•• {a.accountNumber.slice(-4)}
                      <span className="ml-2 text-xs text-muted-foreground">{a.accountName}</span>
                    </span>
                    {a.isDefault && <Badge variant="outline">Default</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {payouts.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-medium">To</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((p) => {
                  const st = PAYOUT_STATUS[p.status] ?? { label: p.status, variant: "secondary" as const };
                  return (
                    <tr key={p.id} className="border-b border-border/60 last:border-0">
                      <td className="px-4 py-3">
                        {p.bankName}
                        <span className="ml-2 text-xs text-muted-foreground">{p.id.slice(0, 8)}</span>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {formatKobo(p.amountKobo)}
                        <span className="ml-2 text-xs text-muted-foreground">({formatCredits(p.amountCredits)} credits)</span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(p.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent activity */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">Recent activity</h2>
        {transactions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No transactions yet. Top up to get started.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id} className="border-b border-border/60 last:border-0">
                    <td className="px-4 py-3">
                      {TX_LABELS[tx.type] ?? tx.type}
                      <span className="ml-2 text-xs text-muted-foreground">via {tx.provider}</span>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {tx.amountCredits > 0 ? "+" : ""}
                      {formatCredits(tx.amountCredits)}{" "}
                      <span
                        className={cn(
                          "text-xs",
                          tx.amountUsdCents != null || tx.amountNgnKobo != null ? "text-muted-foreground" : "hidden"
                        )}
                      >
                        · {formatCurrency(tx.amountUsdCents, tx.amountNgnKobo)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={tx.status === "completed" ? "success" : tx.status === "failed" ? "destructive" : "warning"}
                      >
                        {tx.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(tx.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {wallet.tier === "free" && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          {tierBusy === "free" && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
          You&apos;re on the Free plan. Switch to Paid after a purchase to unlock the full experience.
        </p>
      )}
    </div>
  );
}

function PlanCard({
  active,
  busy,
  title,
  icon,
  badge,
  onClick,
  children,
}: {
  active: boolean;
  busy: boolean;
  title: string;
  icon: React.ReactNode;
  badge?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className={cn(
        "relative flex flex-col items-start gap-2 rounded-2xl border p-5 text-left transition-colors",
        active ? "border-foreground/25 bg-foreground text-background" : "bg-card border-border hover:border-foreground/30"
      )}
    >
      <div className="flex w-full items-center justify-between">
        <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", active ? "bg-background/10" : "bg-muted")}>
          {icon}
        </span>
        <Badge variant={active ? "secondary" : "outline"}>{active ? "Current" : "Switch"}</Badge>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <h3 className="text-base font-semibold">{title}</h3>
        {badge && <span className="text-xs opacity-70">{badge}</span>}
      </div>
      <div className={cn("text-sm", active ? "text-background/80" : "text-muted-foreground")}>{children}</div>
      {busy && <LoaderCircle className="absolute top-5 right-14 h-4 w-4 animate-spin text-background/70" />}
    </button>
  );
}