import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NGN_PER_USD, PAYOUT_MIN_KOBO } from "@/lib/payments/catalog";
import { getOrCreateWallet } from "@/lib/payments/credits";
import { createPayout, listPayoutData } from "@/lib/payments/operations";
import { generatePaystackReference, isPaystackConfigured } from "@/lib/payments/paystack";

export const runtime = "nodejs";

const payoutSchema = z.object({
  accountId: z.string().min(1),
  amountKobo: z.number().int().positive(),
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
    return NextResponse.json({ error: "Payouts are not configured yet" }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = payoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { accountId, amountKobo } = parsed.data;

  if (amountKobo < PAYOUT_MIN_KOBO) {
    return NextResponse.json(
      { error: `Minimum payout is ₦${(PAYOUT_MIN_KOBO / 100).toLocaleString("en-NG")}` },
      { status: 400 }
    );
  }

  const account = await prisma.payoutAccount.findFirst({
    where: { id: accountId, userId: user.id },
  });
  if (!account) {
    return NextResponse.json({ error: "Payout account not found" }, { status: 404 });
  }

  const credits = Math.ceil(amountKobo / NGN_PER_USD);
  const wallet = await getOrCreateWallet(user.id);
  if (wallet.availableCredits < credits) {
    return NextResponse.json(
      { error: `Not enough credits to withdraw ₦${(amountKobo / 100).toLocaleString("en-NG")}` },
      { status: 400 }
    );
  }

  const reference = generatePaystackReference("kkpayout");

  let result;
  try {
    result = await createPayout({
      userId: user.id,
      account,
      amountKobo,
      credits,
      reference,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Payout could not be started" },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    reference,
    amountKobo,
    credits,
    status: result.status,
  });
}

export async function GET() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const { accounts, payouts } = await listPayoutData(user.id);

  return NextResponse.json({
    configured: isPaystackConfigured(),
    minKobo: PAYOUT_MIN_KOBO,
    ngnPerUsd: NGN_PER_USD,
    accounts,
    payouts,
  });
}