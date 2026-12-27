import type { Metadata } from "next";
import { Mic, SlidersHorizontal, Sparkles, AudioLines, Clapperboard, Bot, ArrowRight, Images, QrCode, Shrink, Scissors, FileText, Zap, ScanText, Wallet } from "lucide-react";
import { auth } from "@/lib/auth";
import { CompactStats } from "@/components/compact-stats";
import { DashboardAccountControls } from "@/components/dashboard-account-controls";
import { DashboardShell } from "@/components/dashboard-shell";
import { ReferralCard } from "@/components/referral-card";
import { ActivityCard } from "@/components/activity-card";

export const metadata: Metadata = { title: "Dashboard — Klassiq-Klones" };

interface QuickAction {
  href: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  badge?: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    href: "/clone",
    label: "Clone a Voice",
    description: "Record or upload a 10s–2min sample to create an instant voice clone.",
    icon: <Mic className="h-6 w-6" />,
  },
  {
    href: "/studio",
    label: "Voice Studio",
    description: "Generate TTS with prosody control, emotion tags, and waveform playback.",
    icon: <SlidersHorizontal className="h-6 w-6" />,
  },
  {
    href: "/klassiq-voice",
    label: "Klassiq Voice",
    description: "Premium voice models with enhanced quality and style options.",
    icon: <Sparkles className="h-6 w-6" />,
    badge: "New",
  },
  {
    href: "/visualizer",
    label: "Audio Visualizer",
    description: "Real-time waveform and spectrum visualization for your audio.",
    icon: <AudioLines className="h-6 w-6" />,
  },
  {
    href: "/lipsync",
    label: "Video & Lip Sync",
    description: "Sync generated audio to video with AI-powered lip synchronization.",
    icon: <Clapperboard className="h-6 w-6" />,
  },
  {
    href: "/ai-chat",
    label: "AI Assistant",
    description: "Chat with AI to generate scripts, refine prompts, and brainstorm.",
    icon: <Bot className="h-6 w-6" />,
  },
  {
    href: "/image-combiner",
    label: "Image Combiner",
    description: "Merge, combine and stitch images into one picture in your browser.",
    icon: <Images className="h-6 w-6" />,
  },
  {
    href: "/qr-studio",
    label: "QR Studio",
    description: "Generate custom QR codes in your browser — colors, logo overlay and PDF export.",
    icon: <QrCode className="h-6 w-6" />,
  },
  {
    href: "/compressor",
    label: "Image Compressor",
    description: "Compress, resize and convert JPG, PNG and WebP images in your browser.",
    icon: <Shrink className="h-6 w-6" />,
  },
  {
    href: "/pdf-tools",
    label: "PDF Tools",
    description: "Merge, split, reorder and edit PDFs in your browser.",
    icon: <Scissors className="h-6 w-6" />,
  },
  {
    href: "/transcribe",
    label: "Transcription",
    description: "Convert speech to text with timestamps and SRT/TXT export.",
    icon: <FileText className="h-6 w-6" />,
  },
  {
    href: "/bg-remover",
    label: "Background Remover",
    description: "Free AI background removal in your browser.",
    icon: <Zap className="h-6 w-6" />,
  },
  {
    href: "/image-to-text",
    label: "Image to Text",
    description: "Extract text from images with OCR in your browser.",
    icon: <ScanText className="h-6 w-6" />,
  },
  {
    href: "/media-converter",
    label: "Media Converter",
    description: "Free video and audio conversion in your browser.",
    icon: <Clapperboard className="h-6 w-6" />,
  },
  {
    href: "/billing",
    label: "Billing & Wallet",
    description: "Manage your account, credits and wallet balance.",
    icon: <Wallet className="h-6 w-6" />,
  },
];

function Avatar({ name }: { name?: string | null }) {
  const initials = (name ?? "KK").slice(0, 2).toUpperCase();
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
      {initials}
    </div>
  );
}

function QuickActionCard({ action }: { action: QuickAction }) {
  return (
    <a
      href={action.href}
      className="group flex flex-col gap-3 glass-card glass-card-hover rounded-2xl p-5"
    >
      {action.badge && (
        <span className="absolute -top-2 -right-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
          {action.badge}
        </span>
      )}
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-foreground/5">
        {action.icon}
      </div>
      <h2 className="font-semibold text-lg">{action.label}</h2>
      <p className="text-sm text-muted-foreground">{action.description}</p>
      <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary">
        Open <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </span>
    </a>
  );
}

export default async function DashboardPage() {
  const user = await auth();

  return (
    <DashboardShell userEmail={user?.email}>
      <div className="relative mx-auto w-full max-w-7xl flex-1 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 md:pb-12 md:pt-10 lg:px-8">
        {/* Subtle background waveform pattern */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 w-full select-none opacity-[0.06]"
          viewBox="0 0 1440 320"
          preserveAspectRatio="xMidYMid slice"
          style={{
            maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.9), rgba(0,0,0,0) 90%)",
            WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.9), rgba(0,0,0,0) 90%)",
          }}
        >
          {(() => {
            const bars: React.ReactNode[] = [];
            const heights = [
              120, 60, 180, 90, 240, 130, 70, 200, 100, 260, 150, 80, 220, 110, 60, 170, 250, 140, 90, 230,
              120, 200, 70, 160, 280, 100, 190, 130, 250, 80, 210, 150, 60, 180, 240, 110, 200, 90, 260, 140,
              70, 230, 120, 190, 100, 250, 160, 80, 210, 150, 60, 180, 240, 110, 200, 90, 230, 140, 250, 120,
              80, 210, 160, 260, 100, 190, 130, 240, 70, 180, 150, 220, 90, 200, 120, 170, 230, 110, 190, 80,
              250, 140, 210, 100, 260, 160, 120, 240, 70, 200, 180, 90, 230, 150, 110, 220, 140, 190, 250, 130,
              240, 70, 180, 150, 220, 90, 200, 120, 170, 230, 110, 190, 80, 250, 140, 210, 100, 260, 160, 120,
              240, 70, 200, 180, 90, 230, 150, 110, 220, 140, 190, 250, 130,
            ];
            let x = 0;
            for (const h of heights) {
              const barHeight = (h / 280) * 280;
              bars.push(
                <rect
                  key={x}
                  x={x}
                  y={320 - barHeight}
                  width={7}
                  height={barHeight}
                  rx={3.5}
                />
              );
              x += 14;
            }
            return bars;
          })()}
        </svg>

        <div className="relative space-y-8 md:space-y-10">
          {/* Welcome / dashboard header */}
          <section className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Welcome back, <span className="break-words">{user?.name ?? "Creator"}</span>
                <span className="ml-2 inline-flex items-center rounded-full bg-primary/15 px-2.5 py-0.5 align-middle text-[11px] font-semibold text-primary ring-1 ring-inset ring-primary/30">
                  New
                </span>
              </h1>
              <p className="mt-2 text-sm text-muted-foreground max-w-2xl">
                Your premium voice cloning studio — clone, generate, visualize, and export with AI.
              </p>
              {/* Subtle purple waveform decoration */}
              <svg
                aria-hidden="true"
                viewBox="0 0 240 24"
                className="mt-3 h-5 w-56 text-primary/50"
                fill="none"
              >
                <path
                  d="M0 12 Q 10 2, 20 12 T 40 12 T 60 12 T 80 12 T 100 12 T 120 12 T 140 12 T 160 12 T 180 12 T 200 12 T 200 12 T 220 12 T 240 12"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="flex items-center gap-2">
              <DashboardAccountControls userEmail={user?.email} />
              <Avatar name={user?.name} />
            </div>
          </section>

          {/* Statistics — compact horizontal panel */}
          <section aria-label="Your statistics">
            <CompactStats />
          </section>

          {/* Quick actions */}
          <section>
            <div className="mb-4 flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold">Quick actions</h2>
                <p className="text-sm text-muted-foreground">Jump straight into your workflow</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3">
              {QUICK_ACTIONS.map((action) => (
                <QuickActionCard key={action.href} action={action} />
              ))}
            </div>
          </section>

          {/* Activity & Referral */}
          <section className="grid gap-6 lg:grid-cols-2">
            <ActivityCard />
            <ReferralCard />
          </section>
        </div>
      </div>
    </DashboardShell>
  );
}
