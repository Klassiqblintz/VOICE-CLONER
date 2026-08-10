import type { Metadata } from "next";
import { Mic, SlidersHorizontal, Clapperboard, ArrowRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { DashboardStats } from "@/components/dashboard-stats";

export const metadata: Metadata = { title: "Dashboard — Klassik-Klones" };

export default async function DashboardPage() {
  const user = await auth();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-10">
<h1 className="text-2xl font-bold sm:text-3xl">
          Welcome back <span className="break-words">{user?.name ?? "Creator"}</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your voice cloning studio — clone, generate, and export.
        </p>
      </div>

      <div className="mb-10 grid gap-4 sm:grid-cols-2">
        <a
          href="/clone"
          className="group glass-card glass-card-hover rounded-2xl p-6"
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-foreground">
            <Mic className="h-6 w-6 text-background" />
          </div>
          <h2 className="text-lg font-semibold">Clone a Voice</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Record or upload a 10s–2min sample to create an instant voice clone.
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-foreground">
            Start cloning <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </a>
        <a
          href="/studio"
          className="group glass-card glass-card-hover rounded-2xl p-6"
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-foreground">
            <SlidersHorizontal className="h-6 w-6 text-background" />
          </div>
          <h2 className="text-lg font-semibold">Open the Studio</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate TTS with prosody control, emotion tags, and waveform playback.
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-foreground">
            Open studio <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </a>
        <a
          href="/lipsync"
          className="group glass-card glass-card-hover rounded-2xl p-6"
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-foreground">
            <Clapperboard className="h-6 w-6 text-background" />
          </div>
          <h2 className="text-lg font-semibold">Lip Sync Studio</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Re-sync the mouth of any face video to speak your cloned voice.
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-foreground">
            Sync a video <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </a>
      </div>

      <DashboardStats />
    </main>
  );
}