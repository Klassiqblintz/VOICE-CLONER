import type { Metadata } from "next";
import { AudioLabClient } from "@/components/audio-lab/audio-lab-client";

export const metadata: Metadata = { title: "Audio Lab — Klassiq-Klones" };

export default function AudioLabRoute() {
  return <AudioLabClient />;
}
