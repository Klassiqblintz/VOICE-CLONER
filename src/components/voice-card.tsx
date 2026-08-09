"use client";

import { useState } from "react";
import { Mic, Trash2, Play, Pause, Loader2, Sparkles } from "lucide-react";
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
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);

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

  function stopPlayback() {
    setPlaying(false);
    if (audioEl) {
      audioEl.pause();
      setAudioEl(null);
    }
  }

  async function togglePlay() {
    if (playing) {
      stopPlayback();
      return;
    }
    setLoadingSample(true);
    try {
      const res = await fetch(`/api/voices/${voice.id}/preview`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error ?? "Could not prepare the clone demo", "error");
        return;
      }
      const audio = new Audio(json.audioUrl as string);
      setAudioEl(audio);
      audio.onended = () => setPlaying(false);
      audio.onplay = () => setPlaying(true);
      await audio.play();
    } catch {
      toast("Could not play the clone demo", "error");
    } finally {
      setLoadingSample(false);
    }
  }

  return (
    <div className="glass-card glass-card-hover group relative overflow-hidden rounded-2xl p-5">
      <div className="absolute inset-x-0 top-0 h-1 bg-brand-gradient opacity-0 transition-opacity group-hover:opacity-100" />

      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-gradient p-[2px]">
            <span className="flex h-full w-full items-center justify-center rounded-full bg-[#0d0d11]">
              <Mic className="h-5 w-5 text-violet-300" />
            </span>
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
          disabled={loadingSample || voice.state !== "trained"}
          title={
            voice.state !== "trained"
              ? "Demo available once the clone is ready"
              : "Plays your cloned voice speaking a demo line"
          }
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-full border border-white/10 py-2 text-sm font-medium transition-all",
            playing
              ? "border-violet-500/40 bg-violet-500/10 text-violet-200"
              : "hover:bg-white/5 hover:text-foreground",
            (loadingSample || voice.state !== "trained") && "cursor-not-allowed opacity-50"
          )}
        >
          {loadingSample ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : playing ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Sparkles className="h-4 w-4 text-violet-300" />
          )}
          {loadingSample
            ? "Preparing clone demo…"
            : playing
              ? "Pause"
              : "Play cloned demo"}
        </button>
        <button
          onClick={() => {
            if (confirm(`Delete voice "${voice.title}"? This also removes its generation history.`))
              onDelete(voice.id);
          }}
          disabled={deleting}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-muted-foreground transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
          aria-label="Delete voice"
        >
          {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
