import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AudioWaveform, Mic, Clock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";
import { VoiceDemoPlayer } from "@/components/share/voice-demo-player";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const voice = await prisma.voice.findUnique({
    where: { shareToken: token },
    select: { title: true, description: true },
  });
  if (!voice) {
    return { title: "Voice not found — Klassiq-Klones" };
  }
  return {
    title: `${voice.title} — Cloned voice`,
    description:
      voice.description ??
      `Listen to the cloned voice "${voice.title}" on Klassiq-Klones.`,
  };
}

export default async function VoiceSharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const voice = await prisma.voice.findUnique({
    where: { shareToken: token },
  });

  if (!voice) notFound();

  const trained = voice.state === "trained" || voice.state === "ready";
  const fileName = `${voice.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-demo.mp3`;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col px-4 py-10 sm:px-6">
      <div className="mb-8 flex items-center justify-between">
        <a href="/register" className="flex items-center gap-2 font-semibold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground">
            <AudioWaveform className="h-4 w-4 text-background" />
          </span>
          Klassiq-Klones
        </a>
        <a
          href="/register"
          className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          Create your own clone
        </a>
      </div>

      <div className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
        <Mic className="h-4 w-4" /> Shared cloned voice
      </div>

      <div className="mb-6 flex items-center gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-foreground">
          <Mic className="h-8 w-8 text-background" />
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold sm:text-3xl">{voice.title}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" /> Cloned {formatDateTime(voice.createdAt)}
          </p>
        </div>
      </div>

      {voice.description && (
        <p className="mb-8 text-sm text-muted-foreground">{voice.description}</p>
      )}

      {trained ? (
        <VoiceDemoPlayer
          voiceId={voice.id}
          shareToken={token}
          fileName={fileName}
        />
      ) : (
        <div className="glass-card rounded-2xl p-5 text-center text-sm text-muted-foreground">
          This voice is still being trained — check back soon.
        </div>
      )}

      <div className="mt-10 rounded-2xl border border-border bg-card p-6 text-center">
        <h2 className="text-lg font-semibold">Want a voice like this?</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Record 10 seconds of your own voice and clone it in minutes.
        </p>
        <a
          href="/register"
          className="mt-4 inline-flex items-center justify-center rounded-full bg-foreground px-6 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-90"
        >
          Create your own clone
        </a>
      </div>

      <p className="mt-8 text-center text-xs text-muted-foreground">
        Made with Klassiq-Klones — instant voice cloning studio.
      </p>
    </main>
  );
}