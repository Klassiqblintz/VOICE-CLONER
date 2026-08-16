"use client";

import { useState } from "react";
import { Mic, Trash2, Play, Pause, Loader2, Link2, Check } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { toast } from "@/store/toast";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Voice } from "@/hooks/use-voices";

export function VoiceCard({
  voice,
  onDelete,
  deleting,
  selectMode = false,
  selected = false,
  onToggleSelect,
}: {
  voice: Voice;
  onDelete: (id: string) => void;
  deleting: boolean;
  selectMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);

  const stateBadge =
    voice.state === "created" ? (
      <Badge variant="warning">Training</Badge>
    ) : voice.state === "failed" || voice.state === "error" ? (
      <Badge variant="destructive">Failed</Badge>
    ) : null;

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
    <div
      className={cn(
        "glass-card glass-card-hover rounded-2xl p-3 transition-all",
        selectMode && selected && "ring-2 ring-foreground",
        selectMode && !selected && "opacity-70"
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {selectMode && (
            <button
              onClick={() => onToggleSelect?.(voice.id)}
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors",
                selected
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card hover:border-foreground/40"
              )}
              aria-label={selected ? "Deselect voice" : "Select voice"}
            >
              {selected && <Check className="h-3.5 w-3.5" />}
            </button>
          )}
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground">
            <Mic className="h-4 w-4 text-background" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold">{voice.title}</h3>
            <p className="text-[11px] text-muted-foreground">
              Created {formatDateTime(voice.createdAt)}
            </p>
          </div>
        </div>
        {stateBadge}
      </div>

      {voice.description && (
        <p className="mb-2 hidden line-clamp-1 text-xs text-muted-foreground sm:block">
          {voice.description}
        </p>
      )}

      {!selectMode && (
        <div className="flex items-center gap-1.5">
        <button
          onClick={togglePlay}
          disabled={loadingSample || voice.state !== "trained"}
          title={
            voice.state !== "trained"
              ? "Demo available once the clone is ready"
              : "Plays your cloned voice speaking a demo line"
          }
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-card py-1.5 text-xs font-medium transition-all",
            playing
              ? "border-foreground bg-foreground text-background"
              : "hover:bg-muted hover:text-foreground",
            (loadingSample || voice.state !== "trained") && "cursor-not-allowed opacity-50"
          )}
        >
          {loadingSample ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : playing ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          {loadingSample
            ? "Preparing…"
            : playing
              ? "Pause"
              : "Play demo"}
        </button>
        <button
          onClick={async () => {
            try {
              const res = await fetch(`/api/voices/${voice.id}/share`, { method: "POST" });
              const json = await res.json().catch(() => ({}));
              if (!res.ok) throw new Error(json.error ?? "Could not create share link");
              const link = `${window.location.origin}${json.url}`;
              await navigator.clipboard.writeText(link);
              toast("Voice share link copied to clipboard", "success");
            } catch {
              toast("Could not create share link", "error");
            }
          }}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/40 hover:bg-muted hover:text-foreground"
          aria-label="Share voice"
          title="Copy share link"
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => {
            if (confirm(`Delete voice "${voice.title}"? This also removes its generation history.`))
              onDelete(voice.id);
          }}
          disabled={deleting}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
          aria-label="Delete voice"
        >
          {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
        </button>
      </div>
      )}
    </div>
  );
}
