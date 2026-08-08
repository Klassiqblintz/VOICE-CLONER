"use client";

import { useState } from "react";
import { Mic, Trash2, Play, Pause, Loader2 } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { toast } from "@/store/toast";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Voice } from "@/hooks/use-voices";

export function VoiceCard({
  voice,
  onDelete,
  deleting,
}: {
  voice: Voice;
  onDelete: (id: string) => void;
  deleting: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);

  const stateBadge =
    voice.state === "trained" ? (
      <Badge variant="success">Ready</Badge>
    ) : voice.state === "created" ? (
      <Badge variant="warning">Training</Badge>
    ) : voice.state === "failed" || voice.state === "error" ? (
      <Badge variant="destructive">Failed</Badge>
    ) : (
      <Badge variant="secondary">{voice.state}</Badge>
    );

  async function togglePlay() {
    if (playing) {
      setPlaying(false);
      const els = document.querySelectorAll("audio");
      els.forEach((a) => a.pause());
      return;
    }
    setLoadingSample(true);
    try {
      const res = await fetch(`/api/voices/${voice.id}/sample`);
      if (!res.ok) throw new Error("Sample not found");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => setPlaying(false);
      audio.onplay = () => setPlaying(true);
      await audio.play();
    } catch {
      toast("Could not load the sample audio", "error");
    } finally {
      setLoadingSample(false);
    }
  }

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 transition-all hover:border-purple-500/40">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-purple-600 via-fuchsia-500 to-emerald-500 opacity-0 transition-opacity group-hover:opacity-100" />

      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600/30 to-emerald-500/30">
            <Mic className="h-5 w-5 text-purple-300" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-semibold">{voice.title}</h3>
            <p className="text-xs text-muted-foreground">
              Created {formatDateTime(voice.createdAt)}
            </p>
          </div>
        </div>
        {stateBadge}
      </div>

      {voice.description && (
        <p className="mb-4 line-clamp-2 text-sm text-muted-foreground">{voice.description}</p>
      )}

      <div className="flex items-center gap-2">
        <button
          onClick={togglePlay}
          disabled={loadingSample}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-lg border border-border py-2 text-sm font-medium transition-all",
            playing
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
              : "hover:bg-muted hover:text-foreground"
          )}
        >
          {loadingSample ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : playing ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {playing ? "Pause" : "Play sample"}
        </button>
        <button
          onClick={() => {
            if (confirm(`Delete voice "${voice.title}"?`)) onDelete(voice.id);
          }}
          disabled={deleting}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
          aria-label="Delete voice"
        >
          {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}