import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { LipsyncClient } from "@/components/lipsync-client";

export const metadata: Metadata = { title: "Lipsync — Klassiq-Klones" };

export default async function LipsyncPage() {
  await auth();
  return <LipsyncClient />;
}
