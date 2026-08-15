import type { Metadata } from "next";
import { AIChatClient } from "@/components/ai-chat/ai-chat-client";

export const metadata: Metadata = { title: "AI Chat — Klassiq-Klones" };

export default function AIChatRoute() {
  return <AIChatClient />;
}