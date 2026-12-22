import type { Metadata } from "next";
import { CloneClient } from "@/components/clone-client";

export const metadata: Metadata = { title: "Clone Voice — Klassiq-Klones" };

export default function ClonePage() {
  return <CloneClient />;
}