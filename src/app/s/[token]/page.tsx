import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AudioWaveform, Link2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";
import { SharePlayer } from "@/components/share/share-player";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const generation = await prisma.generation.findUnique({
    where: { shareToken: token },
    include: { voice: { select: { title: true } } },
  });
  if (!generation) {
    return { title: "Audio not found — Klassiq-Klones" };
  }
  return {
    title: `${generation.voice.title} — Shared audio`,
    description: `Listen to a voice generation from ${generation.voice.title} on Klassiq-Klones.`,
  };
}

export default async function SharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const generation = await prisma.generation.findUnique({
    where: { shareToken: token },
    include: { voice: { select: { title: true } } },
  });

  if (!generation) notFound();

  if (generation.shareExpiresAt && generation.shareExpiresAt < new Date()) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-4 py-10 text-center sm:px-6">
        <h1 className="text-2xl font-bold">This share link has expired</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The owner can create a new link from their studio history.
        </p>
      </main>
    );
  }

  await prisma.generation.update({
    where: { id: generation.id },
    data: { shareViews: { increment: 1 } },
  });

  const variant = generation.selectedVariant ?? 0;
  const audioUrl = `/api/generations/${generation.id}/audio?variant=${variant}&share=${token}`;
  const downloadUrl = `${audioUrl}&download=1`;
  const fileName = `${generation.voice.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-variant-${variant + 1}.mp3`;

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
        <Link2 className="h-4 w-4" /> Shared voice generation
      </div>

      <h1 className="mb-2 text-2xl font-bold sm:text-3xl">{generation.voice.title}</h1>
      <p className="mb-1 text-sm text-muted-foreground">
        Generated {formatDateTime(generation.createdAt)}
      </p>
      <p className="mb-8 line-clamp-3 text-sm text-muted-foreground">
        &quot;{generation.text}&quot;
      </p>

      <SharePlayer
        audioUrl={audioUrl}
        downloadUrl={downloadUrl}
        fileName={fileName}
      />

      <p className="mt-8 text-center text-xs text-muted-foreground">
        Made with Klassiq-Klones — clone your own voice and speak any text.
      </p>
    </main>
  );
}