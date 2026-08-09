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
          disabled={loadingSample || voice.state !== "trained"}
          title={
            voice.state !== "trained"
              ? "Demo available once the clone is ready"
              : "Plays your cloned voice speaking a demo line"
          }
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-lg border border-border py-2 text-sm font-medium transition-all",
            playing
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
              : "hover:bg-muted hover:text-foreground",
            (loadingSample || voice.state !== "trained") && "cursor-not-allowed opacity-50"
          )}
        >
          {loadingSample ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : playing ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Sparkles className="h-4 w-4 text-emerald-400" />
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
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
          aria-label="Delete voice"
        >
          {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
