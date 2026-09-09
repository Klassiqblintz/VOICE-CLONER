import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPaystackConfigured, paystackCreateRecipient, paystackListBanks, paystackResolveAccount } from "@/lib/payments/paystack";

export const runtime = "nodejs";

const accountSchema = z.object({
  bankCode: z.string().min(3).max(20),
  accountNumber: z.string().length(10),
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

  const parsed = accountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bank details" }, { status: 400 });
  }

  const { bankCode, accountNumber } = parsed.data;

  const existing = await prisma.payoutAccount.findFirst({
    where: { userId: user.id, bankCode, accountNumber },
  });
  if (existing) {
    return NextResponse.json({ account: existing });
  }

  let resolved;
  try {
    resolved = await paystackResolveAccount(bankCode, accountNumber);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not verify account" },
      { status: 400 }
    );
  }

  if (!resolved.accountName) {
    return NextResponse.json({ error: "Could not verify account" }, { status: 400 });
  }

  const banks = await paystackListBanks();
  const bankName = banks.find((b) => b.code === bankCode)?.name ?? bankCode;

  const recipient = await paystackCreateRecipient({
    name: resolved.accountName,
    bankCode,
    accountNumber,
  });

  const count = await prisma.payoutAccount.count({ where: { userId: user.id } });

  const account = await prisma.payoutAccount.create({
    data: {
      userId: user.id,
      provider: "paystack",
      providerRef: recipient.recipient_code,
      bankCode,
      bankName,
      accountNumber,
      accountName: resolved.accountName,
      isDefault: count === 0,
    },
  });

  return NextResponse.json({ account }, { status: 201 });
}