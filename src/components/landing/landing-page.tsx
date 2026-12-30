"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AudioLines,
  ArrowRight,
  Check,
  Menu,
  Mic,
  Play,
  Sparkles,
  Wand2,
  X,
  Layers,
  SlidersHorizontal,
} from "lucide-react";
import { VoiceCloneDemo } from "@/components/landing/voice-clone-demo";

export interface PreviewVoice {
  id: string;
  name: string;
  description?: string;
  language?: string;
  previewUrl?: string;
}

const DARK_VARS = {
  "--background": "#090912",
  "--foreground": "#FFFFFF",
  "--card": "#10101B",
  "--card-foreground": "#FFFFFF",
  "--muted": "#191927",
  "--muted-foreground": "#8A8AA3",
  "--border": "#242437",
  "--border-strong": "#303044",
  "--input": "#191927",
  "--primary": "#7C3AED",
  "--primary-foreground": "#FFFFFF",
  "--primary-hover": "#6D28D9",
  "--primary-muted": "#7C3AED1A",
  "--secondary": "#A78BFA",
  "--accent": "#22D3EE",
  "--ring-offset": "#090912",
  "--elevated": "#191927",
  "--sidebar": "#0D0D18",
} as React.CSSProperties;

export function LandingPage({
  session,
  previewVoices,
}: {
  session: boolean;
  previewVoices: PreviewVoice[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const startHref = session ? "/clone" : "/register";

  return (
    <div
      style={DARK_VARS}
      className="relative min-h-screen overflow-x-clip bg-[#090912] text-white antialiased selection:bg-[#7C3AED]/40"
    >
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#090912]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#5B21B6]">
              <AudioLines className="h-5 w-5 text-white" />
            </span>
            <span className="text-[17px] font-semibold tracking-tight">Klassiq-Klones</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <Link href="/clone" className="rounded-lg px-3 py-2 text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white">
              Product
            </Link>
            <Link href="/studio" className="rounded-lg px-3 py-2 text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white">
              Voice Library
            </Link>
            <Link href="#use-cases" className="rounded-lg px-3 py-2 text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white">
              Use Cases
            </Link>
            <Link href="/billing" className="rounded-lg px-3 py-2 text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white">
              Pricing
            </Link>
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {session ? (
              <Link href="/dashboard" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#7C3AED] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9]">
                Go to Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link href="/login" className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium text-white/75 transition-colors hover:bg-white/5 hover:text-white">
                  Log In
                </Link>
                <Link href="/register" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#7C3AED] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9]">
                  Start Creating <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-white/80 hover:bg-white/5 md:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-white/[0.06] bg-[#0D0D18] px-4 py-4 md:hidden">
            <div className="flex flex-col gap-1">
              {[
                ["Product", "/clone"],
                ["Voice Library", "/studio"],
                ["Use Cases", "#use-cases"],
                ["Pricing", "/billing"],
              ].map(([label, href]) => (
                <Link
                  key={label}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm text-white/75 hover:bg-white/5"
                >
                  {label}
                </Link>
              ))}
              <div className="mt-2 flex gap-2 border-t border-white/[0.06] pt-3">
                {session ? (
                  <Link href="/dashboard" className="flex h-11 flex-1 items-center justify-center rounded-lg bg-[#7C3AED] text-sm font-semibold">
                    Go to Dashboard
                  </Link>
                ) : (
                  <>
                    <Link href="/login" className="flex h-11 flex-1 items-center justify-center rounded-lg border border-white/10 text-sm font-medium">
                      Log In
                    </Link>
                    <Link href="/register" className="flex h-11 flex-1 items-center justify-center rounded-lg bg-[#7C3AED] text-sm font-semibold">
                      Start Creating
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero */}
        <section className="relative">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-[480px] bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,0.18),transparent_65%)]"
          />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.05fr_minmax(0,0.95fr)] lg:items-center lg:gap-14 lg:pb-24 lg:pt-24">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/65">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE]" />
                AI voice cloning &amp; speech synthesis
              </span>
              <h1 className="mt-5 text-[2.15rem] font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                Your voice,
                <br />
                <span className="text-[#A78BFA]">cloned in seconds.</span>
              </h1>
              <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-white/60 sm:text-base">
                Record a short sample, clone your voice instantly or professionally, and
                generate studio-quality speech with emotion and prosody control.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={startHref}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9]"
                >
                  <Mic className="h-4 w-4" /> Create Your Voice Clone
                </Link>
                <Link
                  href={session ? "/studio" : "/login"}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-6 text-sm font-medium text-white/85 transition-colors hover:bg-white/[0.07]"
                >
                  Open Studio <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <dl className="mt-9 grid max-w-md grid-cols-3 gap-4 border-t border-white/[0.06] pt-6">
                {[
                  ["10–120s", "sample length"],
                  ["Instant", "clone speed"],
                  ["40+", "emotion tags"],
                ].map(([value, label]) => (
                  <div key={label}>
                    <dt className="text-lg font-semibold text-white">{value}</dt>
                    <dd className="mt-0.5 text-[11px] uppercase tracking-wider text-white/45">{label}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Voice clone demo */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#10101B] p-4 shadow-2xl shadow-black/40 sm:p-6">
              <VoiceCloneDemo />
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section className="border-t border-white/[0.06] py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">From sample to speech in three steps</h2>
              <p className="mt-3 text-sm leading-relaxed text-white/55">
                No training pipeline to manage. Your voice is ready almost immediately.
              </p>
            </div>
            <div className="mt-9 grid gap-4 sm:grid-cols-3">
              {[
                { icon: Mic, title: "Capture a sample", text: "Record live or upload 10–120 seconds of clear speech." },
                { icon: Wand2, title: "Clone your voice", text: "Choose instant or professional cloning and let it train." },
                { icon: Layers, title: "Generate speech", text: "Write in the Studio with emotion tags, then download your audio." },
              ].map((step, i) => (
                <div key={step.title} className="rounded-2xl border border-white/[0.07] bg-[#10101B] p-5">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7C3AED]/15">
                      <step.icon className="h-[18px] w-[18px] text-[#A78BFA]" />
                    </span>
                    <span className="text-xs font-medium text-white/30">0{i + 1}</span>
                  </div>
                  <h3 className="mt-4 text-[15px] font-semibold">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/50">{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="use-cases" className="border-t border-white/[0.06] py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Built for real voice production</h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/55">
              Everything you need to turn a short recording into finished audio.
            </p>
            <div className="mt-9 grid gap-4 sm:grid-cols-3">
              {[
                { icon: AudioLines, title: "Voice Cloning", text: "Instant and professional clones from the same short sample, kept private to your account." },
                { icon: Sparkles, title: "Expressive Speech", text: "Direct delivery with emotion tags, speed, volume, and multiple variants per script." },
                { icon: SlidersHorizontal, title: "Studio", text: "Batch generation, presets, waveform playback and full generation history." },
              ].map((f) => (
                <div key={f.title} className="group rounded-2xl border border-white/[0.07] bg-[#10101B] p-6 transition-colors hover:border-[#7C3AED]/40">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/[0.05]">
                    <f.icon className="h-5 w-5 text-[#22D3EE]" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/50">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Voice previews */}
        {previewVoices.length > 0 && (
          <section className="border-t border-white/[0.06] py-16 lg:py-20">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Hear the quality</h2>
                  <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/55">Sample voices from the library.</p>
                </div>
                <Link href={session ? "/studio" : "/register"} className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A78BFA] hover:text-white">
                  Explore voices <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {previewVoices.map((v) => (
                  <div key={v.id} className="rounded-2xl border border-white/[0.07] bg-[#10101B] p-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#7C3AED]/15">
                        <Play className="h-4 w-4 text-[#A78BFA]" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{v.name}</p>
                        <p className="truncate text-xs text-white/45">
                          {[v.language, v.description].filter(Boolean).join(" · ") || "Library voice"}
                        </p>
                      </div>
                    </div>
                    {v.previewUrl ? (
                      <audio src={v.previewUrl} controls preload="none" className="mt-3 h-9 w-full" />
                    ) : (
                      <p className="mt-3 text-xs text-white/35">Preview unavailable</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Final CTA */}
        <section className="border-t border-white/[0.06] py-16 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#10101B] px-6 py-12 text-center sm:px-12 sm:py-16">
              <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,0.25),transparent_70%)]" />
              <div className="relative">
                <h2 className="mx-auto max-w-xl text-2xl font-semibold tracking-tight sm:text-4xl">Ready to create your voice clone?</h2>
                <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-white/55">
                  Start free, record a sample, and hear your voice in the Studio.
                </p>
                <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                  <Link href={startHref} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-6 text-sm font-semibold text-white hover:bg-[#6D28D9]">
                    <Sparkles className="h-4 w-4" /> Create Your Voice Clone
                  </Link>
                  <Link href={session ? "/studio" : "/login"} className="inline-flex h-12 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] px-6 text-sm font-medium text-white/85 hover:bg-white/[0.07]">
                    {session ? "Open Studio" : "Log In"}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06] bg-[#0B0B14]">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <span className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#7C3AED] to-[#5B21B6]">
                <AudioLines className="h-4 w-4 text-white" />
              </span>
              <span className="text-sm font-semibold">Klassiq-Klones</span>
            </span>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-white/45">
              AI voice cloning and expressive speech synthesis.
            </p>
          </div>
          {[
            { title: "Product", links: [["Voice Cloning", "/clone"], ["Studio", "/studio"], ["Pricing", "/billing"]] },
            { title: "Account", links: [session ? ["Dashboard", "/dashboard"] : ["Log In", "/login"], session ? ["Studio", "/studio"] : ["Register", "/register"]] },
            { title: "More", links: [["Klassiq Voice", "/klassiq-voice"], ["Audio Visualizer", "/visualizer"]] },
          ].map((col) => (
            <div key={col.title}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white/40">{col.title}</h3>
              <ul className="mt-3 space-y-2">
                {col.links.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} className="text-sm text-white/60 transition-colors hover:text-white">{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-white/[0.06]">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-white/35 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span>© {new Date().getFullYear()} Klassiq-Klones. All rights reserved.</span>
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5" /> Built for studio-quality speech</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
