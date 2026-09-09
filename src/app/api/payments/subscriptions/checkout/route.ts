import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findSubscriptionPlan } from "@/lib/payments/catalog";
import { getOrCreatePaystackPlan } from "@/lib/payments/operations";
import { generatePaystackReference, isPaystackConfigured, paystackInitialize } from "@/lib/payments/paystack";

export const runtime = "nodejs";

const checkoutSchema = z.object({
  planId: z.string().min(1),
});

export async function POST(req: Request) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  if (!isPaystackConfigured()) {
    return NextResponse.json({ error: "Subscriptions are not configured yet" }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const plan = findSubscriptionPlan(parsed.data.planId);
  if (!plan) {
    return NextResponse.json({ error: "Unknown plan" }, { status: 400 });
  }

  let planCode: string;
  try {
    planCode = await getOrCreatePaystackPlan(plan);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not set up billing plan" },
      { status: 502 }
    );
  }

  const reference = generatePaystackReference("kksub");
  const origin = req.headers.get("origin") ?? "http://localhost:3000";
  const callbackUrl = `${origin}/billing?subscribed=1&reference=${reference}`;

  await prisma.subscription.create({
    data: {
      userId: user.id,
      provider: "paystack",
      providerSubId: `pending:${reference}`,
      planCode,
      planId: plan.id,
      monthlyCredits: plan.monthlyCredits,
      unlimited: plan.unlimited,
      amountKobo: plan.ngnKobo,
      currency: "NGN",
      status: "pending",
    },
  });

  let init;
  try {
    init = await paystackInitialize({
      email: user.email,
      amountKobo: plan.ngnKobo,
      reference,
      callbackUrl,
      metadata: { userId: user.id, planId: plan.id, subCheckout: true },
    });
  } catch (e) {
    await prisma.subscription.updateMany({
      where: { userId: user.id, providerSubId: `pending:${reference}` },
      data: { status: "cancelled" },
    });
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to start payment" },
      { status: 502 }
    );
  }

  return NextResponse.json({
    reference,
    authorizationUrl: init.authorizationUrl,
    amountKobo: plan.ngnKobo,
    monthlyCredits: plan.monthlyCredits,
    unlimited: plan.unlimited,
  });
}