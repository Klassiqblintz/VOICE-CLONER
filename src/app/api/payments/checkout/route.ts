import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findPackage, creditsGrantedBy } from "@/lib/payments/catalog";
import { generatePaystackReference, isPaystackConfigured, paystackInitialize } from "@/lib/payments/paystack";

export const runtime = "nodejs";

const checkoutSchema = z.object({
  packageId: z.string().min(1),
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
    return NextResponse.json({ error: "Payments are not configured yet" }, { status: 503 });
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

  const pkg = findPackage(parsed.data.packageId);
  if (!pkg) {
    return NextResponse.json({ error: "Unknown package" }, { status: 400 });
  }

  const reference = generatePaystackReference();
  const origin = req.headers.get("origin") ?? "http://localhost:3000";
  const callbackUrl = `${origin}/billing?paid=1&reference=${reference}`;

  const totalCredits = creditsGrantedBy(pkg);

  const pending = await prisma.transaction.create({
    data: {
      userId: user.id,
      type: "topup",
      provider: "paystack",
      providerRef: reference,
      amountCredits: totalCredits,
      amountUsdCents: pkg.usdCents,
      amountNgnKobo: pkg.ngnKobo,
      status: "pending",
      metadata: { packageId: pkg.id },
    },
  });

  let init;
  try {
    init = await paystackInitialize({
      email: user.email,
      amountKobo: pkg.ngnKobo,
      reference,
      callbackUrl,
      metadata: { userId: user.id, packageId: pkg.id },
    });
  } catch (e) {
    await prisma.transaction.update({
      where: { id: pending.id },
      data: { status: "failed" },
    });
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to start payment" },
      { status: 502 }
    );
  }

  return NextResponse.json({
    reference,
    authorizationUrl: init.authorizationUrl,
    accessCode: init.accessCode,
    amountKobo: pkg.ngnKobo,
    totalCredits,
  });
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    configured: isPaystackConfigured(),
  });
}