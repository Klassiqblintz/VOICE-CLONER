import type { Metadata } from "next";
import { Mic, SlidersHorizontal, ArrowRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { DashboardStats } from "@/components/dashboard-stats";
import { ReferralCard } from "@/components/referral-card";
import { ActivityCard } from "@/components/activity-card";

export const metadata: Metadata = { title: "Dashboard — Klassik-Klones" };

export default async function DashboardPage() {
  const user = await auth();

  return (
    <main className="relative mx-auto w-full max-w-6xl flex-1 overflow-hidden px-4 py-8 sm:px-6">
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 w-full select-none opacity-[0.07]"
        viewBox="0 0 1440 320"
        preserveAspectRatio="xMidYMid slice"
        style={{
          maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.9), rgba(0,0,0,0) 90%)",
          WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.9), rgba(0,0,0,0) 90%)",
        }}
      >
        {(() => {
          const bars: React.ReactNode[] = [];
          const heights = [120, 60, 180, 90, 240, 130, 70, 200, 100, 260, 150, 80, 220, 110, 60, 170, 250, 140, 90, 230, 120, 200, 70, 160, 280, 100, 190, 130, 250, 80, 210, 150, 60, 180, 240, 110, 200, 90, 260, 140, 70, 230, 120, 190, 100, 250, 160, 80, 220, 130, 60, 170, 240, 110, 200, 90, 230, 140, 250, 120, 80, 210, 160, 260, 100, 190, 130, 240, 70, 180, 150, 220, 90, 200, 120, 170, 230, 110, 190, 80, 250, 140, 210, 100, 260, 160, 120, 240, 70, 200, 180, 90, 230, 150, 110, 220, 140, 190, 250, 130];
          let x = 0;
          for (const h of heights) {
            const barHeight = (h / 280) * 280;
            bars.push(
              <rect key={x} x={x} y={320 - barHeight} width={7} height={barHeight} rx={3.5} />
            );
            x += 14;
          }
          return bars;
        })()}
      </svg>

      <div className="relative">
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
      </div>

      <DashboardStats />

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <ActivityCard />
        <ReferralCard />
      </div>
      </div>
    </main>
  );
}