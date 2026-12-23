import type { Metadata } from "next";
import { AudioWaveform } from "lucide-react";
import { KlassiqVoicePanel } from "@/components/klassiq-voice/KlassiqVoicePanel";

export const metadata: Metadata = { title: "Klassiq Voice — Klassiq-Klones" };

export default function KlassiqVoicePage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600">
            <AudioWaveform className="h-5 w-5 text-white" />
          </span>{" "}
          Klassiq Voice
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Instant voice cloning, expressive text-to-speech, and realtime voice agents — powered by Inworld AI.
          Clone a voice from 5-15 seconds, design voices from text, or build realtime voice agents with steering.
        </p>
      </div>
      <KlassiqVoicePanel />
    </main>
  );
}
