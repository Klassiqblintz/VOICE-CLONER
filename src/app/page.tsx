import Link from "next/link";
import { AudioWaveform, Mic, Wand2, SlidersHorizontal, Tags, ArrowRight } from "lucide-react";
import { getOptionalUser } from "@/lib/auth";

export default async function HomePage() {
  const session = await getOptionalUser();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-black/10 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground">
              <AudioWaveform className="h-5 w-5 text-background" />
            </span>
            <span className="text-lg font-bold tracking-tight text-foreground">Klassiq-Klones</span>
          </div>
          <div className="flex items-center gap-2">
            {session ? (
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:opacity-90"
              >
                Go to Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:opacity-90"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-4xl px-4 pt-28 pb-20 text-center sm:px-6">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-muted px-4 py-1.5 text-xs font-medium text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-foreground" />
            Powered by Fish Audio s2.1-pro
          </div>
          <h1 className="text-5xl font-extrabold tracking-tight text-foreground sm:text-7xl">
            Your voice, cloned in seconds
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Record a 10-second sample, clone your voice instantly, and generate studio-quality
            speech with emotion tags, prosody control, and waveform playback.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link
              href={session ? "/clone" : "/register"}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-7 text-base font-semibold text-background transition-colors hover:opacity-90"
            >
              <Mic className="h-5 w-5" /> Start cloning free
            </Link>
            <Link
              href={session ? "/studio" : "/login"}
              className="inline-flex h-12 items-center gap-2 rounded-full border border-border bg-card px-7 text-base font-medium text-foreground transition-colors hover:bg-muted"
            >
              <SlidersHorizontal className="h-5 w-5" /> Open Studio
            </Link>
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
                <div className="text-2xl font-bold text-foreground sm:text-3xl">{value}</div>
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
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-foreground">
                <Wand2 className="h-5 w-5 text-background" />
              </div>
              <h3 className="mb-2 font-semibold">Instant Voice Cloning</h3>
              <p className="text-sm text-muted-foreground">
                Upload or record a 10 second to 2 minute sample. Fast-mode training makes your voice
                ready almost immediately.
              </p>
            </div>
            <div className="glass-card glass-card-hover rounded-2xl p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-foreground">
                <SlidersHorizontal className="h-5 w-5 text-background" />
              </div>
              <h3 className="mb-2 font-semibold">Studio-grade Controls</h3>
              <p className="text-sm text-muted-foreground">
                Fine-tune speed, volume, and loudness normalization with precise prosody control
                mapped to the API.
              </p>
            </div>
            <div className="glass-card glass-card-hover rounded-2xl p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-foreground">
                <Tags className="h-5 w-5 text-background" />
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

      <footer className="border-t border-black/10 bg-muted/40">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-12 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground">
              <AudioWaveform className="h-5 w-5 text-background" />
            </span>
            <div>
              <div className="text-sm font-bold text-foreground">Klassiq-Klones</div>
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
            Powered by Fish Audio s2.1-pro
          </div>
        </div>
      </footer>
    </div>
  );
}
