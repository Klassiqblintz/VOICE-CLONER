import type { Metadata } from "next";
import { Scissors, ExternalLink, Music2, Upload, Download, Sparkles } from "lucide-react";

export const metadata: Metadata = { title: "Vocal Remover & Stem Separation — Klassiq-Klones" };

const FADR_URL = "https://fadr.com/";

const STEPS = [
  {
    icon: Upload,
    title: "Upload your track",
    description: "Head over to Fadr and drop in any song — MP3, WAV, YouTube link or SoundCloud.",
  },
  {
    icon: Scissors,
    title: "Separate the stems",
    description: "Fadr splits the track into vocals, drums, bass, melodies and instrumental in about 30 seconds.",
  },
  {
    icon: Download,
    title: "Download & use",
    description: "Grab the vocal-free instrumental for karaoke, or the clean acapella to clone that singer.",
  },
];

export default function AudioLabRoute() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground">
            <Scissors className="h-5 w-5 text-background" />
          </span>{" "}
          Vocal Remover & Stem Separation
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Strip the vocals out of any track or isolate individual stems — powered by Fadr, the finest AI stem
          separation on the planet. It runs in the cloud, so it works on any device without downloading a thing.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {STEPS.map((step, i) => (
          <div key={step.title} className="rounded-2xl border bg-card p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                <step.icon className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-muted-foreground">Step {i + 1}</span>
            </div>
            <h2 className="mt-3 font-semibold">{step.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{step.description}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-col items-start gap-4 rounded-2xl border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-semibold">Free forever, no sign-up required to start</h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Fadr&apos;s free plan gives you unlimited stems and high-quality MP3 downloads — perfect for
              building a karaoke version or grabbing a clean acapella for cloning.
            </p>
          </div>
        </div>
        <a
          href={FADR_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-6 text-base font-medium text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <Music2 className="mr-2 h-4 w-4" />
          Open Fadr
          <ExternalLink className="ml-2 h-4 w-4" />
        </a>
      </div>
    </main>
  );
}