import { createHmac, timingSafeEqual } from "node:crypto";

const PAYSTACK_BASE_URL = process.env.PAYSTACK_BASE_URL?.trim() || "https://api.paystack.co";

export function paystackSecretKey(): string | null {
  return process.env.PAYSTACK_SECRET_KEY?.trim() || null;
}

export function paystackPublicKey(): string | null {
  return process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY?.trim() || null;
}

export function isPaystackConfigured(): boolean {
  return Boolean(paystackSecretKey());
}

export type PaystackInitParams = {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
};

export type PaystackInitResult = {
  reference: string;
  authorizationUrl: string;
  accessCode: string;
};

export async function paystackInitialize(params: PaystackInitParams): Promise<PaystackInitResult> {
  const secret = paystackSecretKey();
  if (!secret) throw new Error("PAYSTACK_SECRET_KEY is not configured");

  const res = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: params.email,
      amount: params.amountKobo,
      reference: params.reference,
      callback_url: params.callbackUrl,
      currency: "NGN",
      metadata: params.metadata,
    }),
  });

  const json = (await res.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: { reference?: string; authorization_url?: string; access_code?: string };
  };

  if (!res.ok || !json.status) {
    throw new Error(`Paystack initialize failed: ${json.message ?? res.statusText}`);
  }

  return {
    reference: json.data?.reference ?? params.reference,
    authorizationUrl: json.data?.authorization_url ?? "",
    accessCode: json.data?.access_code ?? "",
  };
}

export type PaystackTransactionStatus = "success" | "abandoned" | "failed" | "pending" | "reversed";

export type PaystackVerifyResult = {
  status: boolean;
  amountKobo: number;
  currency: string;
  paidAt: string | null;
  reference: string;
  channel: string | null;
  authorizationCode: string | null;
  cardBrand: string | null;
  last4: string | null;
  expMonth: number | null;
  expYear: number | null;
};

export async function paystackVerify(reference: string): Promise<PaystackVerifyResult> {
  const secret = paystackSecretKey();
  if (!secret) throw new Error("PAYSTACK_SECRET_KEY is not configured");

  const res = await fetch(`${PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });

  const json = (await res.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: {
      status?: PaystackTransactionStatus;
      amount?: number;
      currency?: string;
      paid_at?: string | null;
      reference?: string;
      channel?: string | null;
      authorization?: {
        authorization_code?: string | null;
        card_type?: string | null;
        last4?: string | null;
        exp_month?: number | null;
        exp_year?: number | null;
      } | null;
    };
  };

  if (!res.ok || !json.status) {
    throw new Error(`Paystack verify failed: ${json.message ?? res.statusText}`);
  }

  const d = json.data ?? {};
  const auth = d.authorization ?? {};
  return {
    status: (d.status as PaystackTransactionStatus) === "success",
    amountKobo: d.amount ?? 0,
    currency: d.currency ?? "NGN",
    paidAt: d.paid_at ?? null,
    reference: d.reference ?? reference,
    channel: d.channel ?? null,
    authorizationCode: auth.authorization_code ?? null,
    cardBrand: auth.card_type ?? null,
    last4: auth.last4 ?? null,
    expMonth: auth.exp_month ?? null,
    expYear: auth.exp_year ?? null,
  };
}

/**
 * Verifies the `x-paystack-signature` header (HMAC-SHA512 of the raw body
 * signed with the Paystack secret key).
 */
export function verifyPaystackWebhook(rawBody: string, signature: string | null): boolean {
  const secret = paystackSecretKey();
  if (!secret || !signature) return false;

  const expected = createHmac("sha512", secret).update(rawBody, "utf8").digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function generatePaystackReference(prefix = "kk"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function paystackPost<T extends { status?: boolean; message?: string }>(
  path: string,
  body: Record<string, unknown>,
  label: string
): Promise<T> {
  const secret = paystackSecretKey();
  if (!secret) throw new Error("PAYSTACK_SECRET_KEY is not configured");

  const res = await fetch(`${PAYSTACK_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const json = (await res.json().catch(() => ({}))) as T;
  if (!res.ok || json.status === false) {
    throw new Error(`${label} failed: ${json.message ?? res.statusText}`);
  }
  return json;
}

async function paystackGet<T>(path: string, label: string): Promise<T> {
  const secret = paystackSecretKey();
  if (!secret) throw new Error("PAYSTACK_SECRET_KEY is not configured");

  const res = await fetch(`${PAYSTACK_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });

  const json = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string } & T;
  if (!res.ok || json.status === false) {
    throw new Error(`${label} failed: ${json.message ?? res.statusText}`);
  }
  return json;
}

export type PaystackBank = {
  name: string;
  slug: string;
  code: string;
  longcode: string;
  gateway: string | null;
  active: boolean;
};

export async function paystackListBanks(): Promise<PaystackBank[]> {
  const json = await paystackGet<{ data?: PaystackBank[] }>("/bank?currency=NGN&perPage=100", "Bank list");
  return json.data ?? [];
}

export type ResolvedAccount = {
  accountNumber: string;
  accountName: string;
  bankId: number;
  bankCode: string;
};

export async function paystackResolveAccount(bankCode: string, accountNumber: string): Promise<ResolvedAccount> {
  const json = await paystackGet<{ data?: { account_number?: string; account_name?: string; bank_id?: number; bank_code?: string } }>(
    `/bank/resolve?bank_code=${encodeURIComponent(bankCode)}&account_number=${encodeURIComponent(accountNumber)}`,
    "Account resolve"
  );
  return {
    accountNumber: json.data?.account_number ?? accountNumber,
    accountName: json.data?.account_name ?? "",
    bankId: json.data?.bank_id ?? 0,
    bankCode: json.data?.bank_code ?? bankCode,
  };
}

export type PaystackRecipient = {
  recipient_code: string;
  active: boolean;
  name: string;
  type: string;
  currency: string;
};

export async function paystackCreateRecipient(params: {
  name: string;
  bankCode: string;
  accountNumber: string;
  currency?: string;
}): Promise<PaystackRecipient> {
  const json = await paystackPost<{
    data?: { recipient_code?: string; active?: boolean; name?: string; type?: string; currency?: string };
    message?: string;
  }>(
    "/transferrecipient",
    {
      type: "nuban",
      name: params.name,
      account_number: params.accountNumber,
      bank_code: params.bankCode,
      currency: params.currency ?? "NGN",
    },
    "Create recipient"
  );

  return {
    recipient_code: json.data?.recipient_code ?? "",
    active: json.data?.active ?? false,
    name: json.data?.name ?? params.name,
    type: json.data?.type ?? "nuban",
    currency: json.data?.currency ?? params.currency ?? "NGN",
  };
}

export type PaystackTransfer = {
  reference: string;
  transfer_code: string;
  amount: number;
  currency: string;
  status: string; // "pending" | "success" | "failed"
};

export async function paystackInitiateTransfer(params: {
  amountKobo: number;
  recipientCode: string;
  reference: string;
  reason?: string;
}): Promise<PaystackTransfer> {
  const json = await paystackPost<{
    data?: { reference?: string; transfer_code?: string; amount?: number; currency?: string; status?: string };
    message?: string;
  }>(
    "/transfer",
    {
      source: "balance",
      amount: params.amountKobo,
      recipient: params.recipientCode,
      reference: params.reference,
      reason: params.reason ?? "Creator payout",
    },
    "Initiate transfer"
  );

  return {
    reference: json.data?.reference ?? params.reference,
    transfer_code: json.data?.transfer_code ?? "",
    amount: json.data?.amount ?? params.amountKobo,
    currency: json.data?.currency ?? "NGN",
    status: json.data?.status ?? "pending",
  };
}

export async function paystackFetchTransfer(idOrCode: string): Promise<PaystackTransfer> {
  const json = await paystackGet<{
    data?: { reference?: string; transfer_code?: string; amount?: number; currency?: string; status?: string };
  }>(`/transfer/${encodeURIComponent(idOrCode)}`, "Fetch transfer");
  return {
    reference: json.data?.reference ?? idOrCode,
    transfer_code: json.data?.transfer_code ?? idOrCode,
    amount: json.data?.amount ?? 0,
    currency: json.data?.currency ?? "NGN",
    status: json.data?.status ?? "unknown",
  };
}

export type PaystackPlan = {
  name: string;
  plan_code: string;
  amount: number;
  interval: string;
  currency: string;
};

export async function paystackCreatePlan(params: {
  name: string;
  amountKobo: number;
  interval?: string;
  description?: string;
}): Promise<PaystackPlan> {
  const json = await paystackPost<{
    data?: { name?: string; plan_code?: string; amount?: number; interval?: string; currency?: string };
    message?: string;
  }>(
    "/plan",
    {
      name: params.name,
      amount: params.amountKobo,
      interval: params.interval ?? "monthly",
      description: params.description ?? "",
      currency: "NGN",
    },
    "Create plan"
  );

  return {
    name: json.data?.name ?? params.name,
    plan_code: json.data?.plan_code ?? "",
    amount: json.data?.amount ?? params.amountKobo,
    interval: json.data?.interval ?? params.interval ?? "monthly",
    currency: json.data?.currency ?? "NGN",
  };
}

export async function paystackDisableSubscription(code: string, emailToken: string): Promise<void> {
  await paystackPost<{ message?: string }>(
    `/subscription/${encodeURIComponent(code)}/disable`,
    { code, token: emailToken },
    "Disable subscription"
  );
}

export async function paystackFetchSubscription(
  code: string
): Promise<{ status?: string; email_token?: string; cancel_at_period_end?: boolean; subscription_code?: string } | null> {
  try {
    const json = await paystackGet<{
      data?: { status?: string; email_token?: string; cancel_at_period_end?: boolean; subscription_code?: string };
    }>(`/subscription/${encodeURIComponent(code)}`, "Fetch subscription");
    return json.data ?? null;
  } catch {
    return null;
  }
}