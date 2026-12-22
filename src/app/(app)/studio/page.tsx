import type { Metadata } from "next";
import { StudioClient } from "@/components/studio/studio-client";

export const metadata: Metadata = { title: "Studio — Klassiq-Klones" };

export default function StudioPage() {
  return <StudioClient />;
}