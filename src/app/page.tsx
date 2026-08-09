import Link from "next/link";
import {
  AudioWaveform,
  Mic,
  Sparkles,
  Wand2,
  SlidersHorizontal,
  Tags,
  ArrowRight,
} from "lucide-react";
import { getOptionalUser } from "@/lib/auth";

export default async function HomePage() {
  const session = await getOptionalUser();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 to-emerald-500 shadow-lg shadow-purple-950/40">
              <AudioWaveform className="h-5 w-5 text-white" />
            </span>
            <span className="text-lg font-bold tracking-tight">
              Klassiq<span className="bg-gradient-to-r from-purple-400 to-emerald-400 bg-clip-text text-transparent">-Klones</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            {session ? (
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white shadow-sm shadow-purple-950/40 transition-all hover:bg-primary-hover"
              >
                Go to Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white shadow-sm shadow-purple-950/40 transition-all hover:bg-primary-hover"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-purple-600/15 blur-3xl" />
          <div className="pointer-events-none absolute top-40 right-0 h-[300px] w-[300px] rounded-full bg-emerald-500/10 blur-3xl" />

          <div className="relative mx-auto max-w-4xl px-4 pt-24 pb-16 text-center sm:px-6">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-purple-500/30 bg-purple-500/10 px-4 py-1.5 text-xs font-medium text-purple-300">
              <Sparkles className="h-3.5 w-3.5" />
              Powered by Fish Audio s2.1-pro
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">
              Your voice,{" "}
              <span className="bg-gradient-to-r from-purple-400 via-fuchsia-400 to-emerald-400 bg-clip-text text-transparent">
                cloned in seconds
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
              Record a 10-second sample, clone your voice instantly, and generate studio-quality
              speech with emotion tags, prosody control, and waveform playback.
            </p>
            <div className="mt-10 flex items-center justify-center gap-4">
              <Link
                href={session ? "/clone" : "/register"}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 text-base font-semibold text-white shadow-lg shadow-purple-950/40 transition-all hover:bg-primary-hover"
              >
                <Mic className="h-5 w-5" /> Start cloning
              </Link>
              <Link
                href={session ? "/studio" : "/login"}
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-border px-6 text-base font-medium transition-colors hover:bg-muted"
              >
                Open Studio
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-6 transition-colors hover:border-purple-500/40">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/15">
                <Wand2 className="h-5 w-5 text-purple-400" />
              </div>
              <h3 className="mb-2 font-semibold">Instant Voice Cloning</h3>
              <p className="text-sm text-muted-foreground">
                Upload or record a 10 second to 2 minute sample. Fast-mode training makes your voice
                ready almost immediately.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6 transition-colors hover:border-purple-500/40">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15">
                <SlidersHorizontal className="h-5 w-5 text-emerald-400" />
              </div>
              <h3 className="mb-2 font-semibold">Studio-grade Controls</h3>
              <p className="text-sm text-muted-foreground">
                Fine-tune speed, volume, and loudness normalization with precise prosody control
                mapped to the API.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6 transition-colors hover:border-purple-500/40">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-fuchsia-500/15">
                <Tags className="h-5 w-5 text-fuchsia-400" />
              </div>
              <h3 className="mb-2 font-semibold">Emotion Tag Mode</h3>
              <p className="text-sm text-muted-foreground">
                Inject natural-language tags like [whisper], [laugh], and [excited] at the cursor
                for expressive speech.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}