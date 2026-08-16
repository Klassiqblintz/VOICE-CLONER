import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const referredCount = await prisma.user.count({
    where: { referredBy: user.id },
  });

  return NextResponse.json({
    code: user.referralCode,
    url: user.referralCode ? `/register?ref=${user.referralCode}` : null,
    referredCount,
  });
}