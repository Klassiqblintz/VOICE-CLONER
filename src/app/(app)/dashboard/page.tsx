import type { Metadata } from "next";
import { Mic, Sparkles, ArrowRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { DashboardStats } from "@/components/dashboard-stats";

export const metadata: Metadata = { title: "Dashboard — Klassik-Klones" };

export default async function DashboardPage() {
  const user = await auth();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-10">
<h1 className="text-2xl font-bold sm:text-3xl">
          Welcome back{" "}
          <span className="break-words text-brand-gradient">
            {user?.name ?? "Creator"}
          </span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your voice cloning studio — clone, generate, and export.
        </p>
      </div>

      <div className="mb-10 grid gap-4 sm:grid-cols-2">
        <a
          href="/clone"
          className="group glass-card glass-card-hover relative overflow-hidden rounded-2xl p-6"
        >
          <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-violet-600/15 blur-3xl transition-opacity group-hover:opacity-150" />
          <div className="relative mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-gradient">
            <Mic className="h-6 w-6 text-white" />
          </div>
          <h2 className="relative text-lg font-semibold">Clone a Voice</h2>
          <p className="relative mt-1 text-sm text-muted-foreground">
            Record or upload a 10s–2min sample to create an instant voice clone.
          </p>
          <span className="relative mt-4 inline-flex items-center gap-1 text-sm font-medium text-violet-300">
            Start cloning <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </a>
        <a
          href="/studio"
          className="group glass-card glass-card-hover relative overflow-hidden rounded-2xl p-6"
        >
          <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-fuchsia-600/15 blur-3xl transition-opacity group-hover:opacity-150" />
          <div className="relative mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-gradient">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <h2 className="relative text-lg font-semibold">Open the Studio</h2>
          <p className="relative mt-1 text-sm text-muted-foreground">
            Generate TTS with prosody control, emotion tags, and waveform playback.
          </p>
          <span className="relative mt-4 inline-flex items-center gap-1 text-sm font-medium text-fuchsia-300">
            Open studio <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </a>
      </div>

      <DashboardStats />
    </main>
  );
}