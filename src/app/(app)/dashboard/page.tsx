import type { Metadata } from "next";
import { Mic, Sparkles, ArrowRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { DashboardStats } from "@/components/dashboard-stats";

export const metadata: Metadata = { title: "Dashboard — Klassik-Klones" };

export default async function DashboardPage() {
  const session = await auth();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-10">
<h1 className="text-2xl font-bold sm:text-3xl">
          Welcome back{" "}
          <span className="bg-gradient-to-r from-purple-400 to-emerald-400 bg-clip-text text-transparent">
            {session?.user?.name ?? "Creator"}
          </span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your voice cloning studio — clone, generate, and export.
        </p>
      </div>

      <div className="mb-10 grid gap-4 sm:grid-cols-2">
        <a
          href="/clone"
          className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all hover:border-purple-500/40 hover:shadow-xl hover:shadow-purple-950/20"
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/15">
            <Mic className="h-6 w-6 text-purple-400" />
          </div>
          <h2 className="text-lg font-semibold">Clone a Voice</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Record or upload a 10–60s sample to create an instant voice clone.
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
            Start cloning <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </a>
        <a
          href="/studio"
          className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all hover:border-emerald-500/40 hover:shadow-xl hover:shadow-emerald-950/20"
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15">
            <Sparkles className="h-6 w-6 text-emerald-400" />
          </div>
          <h2 className="text-lg font-semibold">Open the Studio</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate TTS with prosody control, emotion tags, and waveform playback.
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-emerald-400">
            Open studio <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </a>
      </div>

      <DashboardStats />
    </main>
  );
}