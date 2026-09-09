import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { completePendingTopup, setTier } from "@/lib/payments/credits";
import { findSubscriptionPlan, NGN_PER_USD } from "@/lib/payments/catalog";
import { grantSubscriptionCycle, refundPayout } from "@/lib/payments/operations";
import { verifyPaystackWebhook } from "@/lib/payments/paystack";
import type { SubscriptionPlan } from "@/lib/payments/catalog";

export const runtime = "nodejs";

type PaystackPayload = {
  event?: string;
  data?: {
    reference?: string;
    status?: string;
    amount?: number;
    customer?: { email?: string };
    plan?: { plan_code?: string };
    subscription_code?: string;
    metadata?: Record<string, unknown>;
    authorization?: {
      authorization_code?: string;
      card_type?: string;
      last4?: string;
      exp_month?: number;
      exp_year?: number;
    } | null;
  };
};

type AuthData = {
  authorization_code?: string;
  card_type?: string;
  last4?: string;
  exp_month?: number;
  exp_year?: number;
} | null;

async function savePaymentMethod(userId: string | undefined, auth: AuthData | undefined) {
  if (!userId || !auth?.authorization_code) return;
  const existing = await prisma.paymentMethod.findFirst({
    where: { userId, provider: "paystack", providerPmId: auth.authorization_code },
  });
  if (existing) return;
  await prisma.paymentMethod.create({
    data: {
      userId,
      provider: "paystack",
      providerPmId: auth.authorization_code,
      brand: auth.card_type ?? null,
      last4: auth.last4 ?? null,
      expMonth: auth.exp_month ?? null,
      expYear: auth.exp_year ?? null,
    },
  });
}

function planFromSubscription(sub: {
  planId: string | null;
  monthlyCredits: number;
  unlimited: boolean;
  amountKobo: number | null;
}): SubscriptionPlan | null {
  if (sub.planId) {
    const found = findSubscriptionPlan(sub.planId);
    if (found) return found;
  }
  return {
    id: sub.planId ?? "custom",
    name: "Custom",
    usdCents: Math.max(1, Math.round((sub.amountKobo ?? 0) / NGN_PER_USD)),
    ngnKobo: sub.amountKobo ?? 0,
    monthlyCredits: sub.monthlyCredits,
    unlimited: sub.unlimited,
  };
}

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-paystack-signature");

  if (!verifyPaystackWebhook(raw, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: PaystackPayload;
  try {
    payload = JSON.parse(raw) as PaystackPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const event = payload.event ?? "unknown";
  await prisma.webhookEvent.create({
    data: { provider: "paystack", eventType: event, payload: payload as object },
  });

  const data = payload.data ?? {};
  const ref = data.reference;

  if (event === "charge.success") {
    const metadata = data.metadata ?? {};
    const planId = typeof metadata.planId === "string" ? metadata.planId : null;

    if (planId) {
      // Initial subscription payment (checkout with plan_code).
      const plan = findSubscriptionPlan(planId);
      const userId = typeof metadata.userId === "string" ? metadata.userId : undefined;

      if (plan && userId && ref) {
        await grantSubscriptionCycle({
          userId,
          plan,
          chargeReference: ref,
          ngnKobo: data.amount ?? plan.ngnKobo,
        });
        await savePaymentMethod(userId, data.authorization);
      }
    } else if (data.plan?.plan_code) {
      // Recurring subscription renewal charge (no custom metadata).
      const email = data.customer?.email;
      const planCode = data.plan.plan_code;
      if (ref && email) {
        const user = await prisma.user.findUnique({ where: { email } });
        if (user) {
          const sub = await prisma.subscription.findFirst({
            where: { userId: user.id, planCode, status: { in: ["active", "attention", "non-renewing"] } },
            orderBy: { createdAt: "desc" },
          });
          if (sub) {
            const plan = planFromSubscription(sub);
            if (plan) {
              await grantSubscriptionCycle({
                userId: user.id,
                plan,
                chargeReference: ref,
                ngnKobo: data.amount ?? plan.ngnKobo,
              });
            }
          }
        }
      }
    } else if (ref) {
      // One-time top-up.
      const completed = await completePendingTopup(ref);
      if (completed) {
        const txRow = await prisma.transaction.findUnique({ where: { providerRef: ref } });
        if (txRow) {
          await setTier(txRow.userId, "paid");
          await savePaymentMethod(txRow.userId, data.authorization);
        }
      }
    }
  }

  if (event === "subscription.create") {
    const subscriptionCode = data.subscription_code;
    const planCode = data.plan?.plan_code;
    const email = data.customer?.email;
    if (subscriptionCode && planCode && email) {
      const user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        await prisma.subscription.updateMany({
          where: { userId: user.id, planCode, status: "pending" },
          data: {
            providerSubId: subscriptionCode,
            status: data.status === "active" ? "active" : "attention",
            cancelAtPeriodEnd: false,
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        });
      }
    }
  }

  if (event === "subscription.disable") {
    const subscriptionCode = data.subscription_code;
    if (subscriptionCode) {
      await prisma.subscription.updateMany({
        where: { providerSubId: subscriptionCode },
        data: { status: "cancelled" },
      });
    }
  }

  if (event === "transfer.success" && ref) {
    await prisma.payout.updateMany({
      where: { providerRef: ref },
      data: { status: "success", failureReason: null, completedAt: new Date() },
    });
  }

  if (event === "transfer.failed" && ref) {
    await refundPayout(ref, "failed", "Transfer failed");
  }

  if (event === "transfer.reversed" && ref) {
    await refundPayout(ref, "reversed", "Transfer reversed");
  }

  return NextResponse.json({ received: true });
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: "/api/payments/webhook/paystack",
    events: [
      "charge.success",
      "subscription.create",
      "subscription.disable",
      "transfer.success",
      "transfer.failed",
      "transfer.reversed",
    ],
  });
}