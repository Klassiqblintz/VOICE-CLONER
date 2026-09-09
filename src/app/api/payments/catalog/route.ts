import { NextResponse } from "next/server";
import { CREDIT_PACKAGES, creditsGrantedBy, NGN_PER_USD } from "@/lib/payments/catalog";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    ngnPerUsd: NGN_PER_USD,
    currency: "NGN",
    packages: CREDIT_PACKAGES.map((p) => ({
      id: p.id,
      name: p.name,
      usdCents: p.usdCents,
      ngnKobo: p.ngnKobo,
      credits: p.credits,
      bonusPercent: p.bonusPercent,
      totalCredits: creditsGrantedBy(p),
      popularity: p.popularity ?? null,
    })),
  });
}