import Link from "next/link";
import {
  AudioWaveform,
  Mic,
  Sparkles,
  Wand2,
  SlidersHorizontal,
  Tags,
  ArrowRight,
  Heart,
} from "lucide-react";
import { getOptionalUser } from "@/lib/auth";

export default async function HomePage() {
  const session = await getOptionalUser();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#050506]/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient shadow-lg shadow-violet-950/50">
              <AudioWaveform className="h-5 w-5 text-white" />
            </span>
            <span className="text-lg font-bold tracking-tight">
              Klassiq<span className="text-brand-gradient">-Klones</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            {session ? (
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-black transition-all hover:bg-white/90"
              >
                Go to Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center rounded-full border border-white/10 px-4 text-sm font-medium text-foreground transition-colors hover:bg-white/5"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center rounded-full bg-white px-4 text-sm font-semibold text-black transition-all hover:bg-white/90"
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
          <div className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-3xl" />
          <div className="pointer-events-none absolute top-40 right-0 h-[300px] w-[300px] rounded-full bg-fuchsia-600/15 blur-3xl" />
          <div className="pointer-events-none absolute top-64 -left-20 h-[280px] w-[280px] rounded-full bg-rose-500/10 blur-3xl" />

          <div className="relative mx-auto max-w-4xl px-4 pt-28 pb-20 text-center sm:px-6">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-4 py-1.5 text-xs font-medium text-violet-300">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
              Powered by Fish Audio s2.1-pro
            </div>
            <h1 className="text-5xl font-extrabold tracking-tight sm:text-7xl">
              Your voice,{" "}
              <span className="text-brand-gradient">cloned in seconds</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
              Record a 10-second sample, clone your voice instantly, and generate studio-quality
              speech with emotion tags, prosody control, and waveform playback.
            </p>
            <div className="mt-10 flex items-center justify-center gap-4">
              <Link
                href={session ? "/clone" : "/register"}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-base font-semibold text-black shadow-lg shadow-black/30 transition-all hover:bg-white/90"
              >
                <Mic className="h-5 w-5" /> Start cloning free
              </Link>
              <Link
                href={session ? "/studio" : "/login"}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/10 px-7 text-base font-medium transition-colors hover:bg-white/5"
              >
                <Sparkles className="h-5 w-5" /> Open Studio
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="glass-card grid grid-cols-2 gap-6 rounded-2xl px-6 py-8 sm:grid-cols-4">
            {[
              ["10s–2min", "sample size"],
              ["3", "variants per generation"],
              ["40+", "emotion tags"],
              ["s2.1-pro", "free model"],
            ].map(([value, label]) => (
              <div key={label} className="text-center">
                <div className="text-2xl font-bold text-brand-gradient sm:text-3xl">{value}</div>
                <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
                  {label}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="glass-card glass-card-hover rounded-2xl p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gradient">
                <Wand2 className="h-5 w-5 text-white" />
              </div>
              <h3 className="mb-2 font-semibold">Instant Voice Cloning</h3>
              <p className="text-sm text-muted-foreground">
                Upload or record a 10 second to 2 minute sample. Fast-mode training makes your voice
                ready almost immediately.
              </p>
            </div>
            <div className="glass-card glass-card-hover rounded-2xl p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gradient">
                <SlidersHorizontal className="h-5 w-5 text-white" />
              </div>
              <h3 className="mb-2 font-semibold">Studio-grade Controls</h3>
              <p className="text-sm text-muted-foreground">
                Fine-tune speed, volume, and loudness normalization with precise prosody control
                mapped to the API.
              </p>
            </div>
            <div className="glass-card glass-card-hover rounded-2xl p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gradient">
                <Tags className="h-5 w-5 text-white" />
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

      <footer className="border-t border-white/8 bg-white/[0.02]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-12 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient">
              <AudioWaveform className="h-5 w-5 text-white" />
            </span>
            <div>
              <div className="text-sm font-bold">
                Klassiq<span className="text-brand-gradient">-Klones</span>
              </div>
              <div className="text-xs text-muted-foreground">Voice cloning studio</div>
            </div>
          </div>
          <nav className="flex items-center gap-6 text-sm text-muted-foreground">
            <Link href="/dashboard" className="transition-colors hover:text-foreground">
              Dashboard
            </Link>
            <Link href="/clone" className="transition-colors hover:text-foreground">
              Clone Voice
            </Link>
            <Link href="/studio" className="transition-colors hover:text-foreground">
              Studio
            </Link>
            <Link href="/login" className="transition-colors hover:text-foreground">
              Log in
            </Link>
          </nav>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Heart className="h-3.5 w-3.5 text-fuchsia-400" />
            Powered by Fish Audio s2.1-pro
          </div>
        </div>
      </footer>
    </div>
  );
}
