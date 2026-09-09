import { NextResponse } from "next/server";
import { z } from "zod";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveSubscription } from "@/lib/payments/operations";
import { paystackDisableSubscription, paystackFetchSubscription, isPaystackConfigured } from "@/lib/payments/paystack";

export const runtime = "nodejs";

const disableSchema = z.object({
  subscriptionId: z.string().min(1),
});

export async function GET() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const [active, history] = await Promise.all([
    getActiveSubscription(user.id),
    prisma.subscription.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return NextResponse.json({
    configured: isPaystackConfigured(),
    active,
    history,
  });
}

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

  const parsed = disableSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const sub = await prisma.subscription.findFirst({
    where: { id: parsed.data.subscriptionId, userId: user.id },
  });
  if (!sub) {
    return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
  }

  if (sub.status === "active" || sub.status === "attention") {
    if (sub.providerSubId.startsWith("pending:")) {
      await prisma.subscription.update({
        where: { id: sub.id },
        data: { status: "cancelled" },
      });
    } else {
      const remote = await paystackFetchSubscription(sub.providerSubId);
      if (remote?.email_token && remote?.subscription_code) {
        await paystackDisableSubscription(remote.subscription_code, remote.email_token);
      }
      await prisma.subscription.update({
        where: { id: sub.id },
        data: { status: "cancelled", cancelAtPeriodEnd: false },
      });
    }
  }

  return NextResponse.json({ ok: true });
}