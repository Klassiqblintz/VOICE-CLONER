"use client";

import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/store/toast";
import { useInworldVoices } from "@/hooks/use-inworld";
import { useQueryClient } from "@tanstack/react-query";
import { getLanguageLabel } from "@/lib/inworld";
import { Mic, Trash2, Play, Pause, Loader2, Globe, Headphones, Sparkles } from "lucide-react";

const emptyVoices = [] as Array<{
  id: string;
  name: string;
  description?: string;
  language?: string;
  type: "instant" | "professional" | "designed";
  model?: string;
  isOwned?: boolean;
}>;

export function CloneList({ onCloned }: { onCloned?: () => void }) {
  const { data, isLoading } = useInworldVoices({ isOwner: true });
  const queryClient = useQueryClient();
  const voices = data?.voices ?? emptyVoices;
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const stopPlayback = useCallback(() => {
    audioElRef.current?.pause();
    audioElRef.current = null;
    setPlayingId(null);
  }, []);

  async function playSample(v: { id: string }) {
    if (playingId === v.id) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setPlayingId(v.id);
    try {
      const res = await fetch(`/api/inworld/voices/${v.id}/preview`, {
        method: "POST",
        signal: AbortSignal.timeout(60_000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.audioUrl) {
        throw new Error(json.error ?? "Could not preview voice");
      }
      const el = new Audio(json.audioUrl);
      el.onended = () => stopPlayback();
      el.onerror = () => {
        toast("Could not preview voice", "error");
        stopPlayback();
      };
      audioElRef.current = el;
      await el.play();
    } catch {
      toast("Could not preview voice", "error");
      stopPlayback();
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this voice? Its stored sample will also be removed.")) return;
    try {
      const res = await fetch(`/api/inworld/voices/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not delete voice");
      toast("Voice deleted", "success");
      queryClient.invalidateQueries({ queryKey: ["inworld-voices"] });
      onCloned?.();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not delete voice", "error");
    }
  }

  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 font-medium">
        <Mic className="h-4 w-4 text-muted-foreground" /> Your Inworld Clones
        {voices.length > 0 && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            {voices.length}
          </span>
        )}
      </h3>
      {isLoading ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          <Loader2 className="mx-auto h-4 w-4 animate-spin" /> Loading voices…
        </p>
      ) : voices.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
          No Inworld clones yet — record or upload a sample above.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {voices.map((v) => (
            <div key={v.id} className="glass-card flex flex-col gap-3 rounded-xl p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{v.name}</p>
                {v.description && (
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{v.description}</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  {v.language && (
                    <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
                      <Globe className="h-3 w-3" /> {getLanguageLabel(v.language)}
                    </span>
                  )}
                  {v.type && (
                    <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 capitalize">
                      <Sparkles className="h-3 w-3" /> {v.type}
                    </span>
                  )}
                  {v.model && (
                    <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
                      <Mic className="h-3 w-3" /> {v.model.replace("inworld-", "").toUpperCase()}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button variant="ghost" size="icon" aria-label="Preview" onClick={() => playSample(v)}>
                  {playingId === v.id ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Use in TTS"
                  onClick={() => {
                    toast(`Select "${v.name}" in the TTS tab to use`, "info");
                  }}
                >
                  <Headphones className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => handleDelete(v.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}