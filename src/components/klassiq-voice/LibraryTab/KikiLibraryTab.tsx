"use client";

import { useState, useCallback, useMemo } from "react";
import { Search, Loader2, Check, Globe, Sparkles, Trash2, Play, Headphones } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/store/toast";
import { useInworldVoices } from "@/hooks/use-inworld";
import { useQueryClient } from "@tanstack/react-query";
import { getLanguageLabel } from "@/lib/inworld";

export function KikiLibraryTab() {
  const { data, isLoading } = useInworldVoices({ isOwner: true });
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);

  const allVoices = useMemo(() => data?.voices ?? [], [data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allVoices;
    return allVoices.filter((v) => {
      return (
        v.name.toLowerCase().includes(q) ||
        (v.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allVoices, query]);

  const stopPlayback = useCallback(() => {
    audioEl?.pause();
    setAudioEl(null);
    setPlayingId(null);
  }, [audioEl]);

  async function handlePreview(v: { id: string }) {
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
      setAudioEl(el);
      await el.play();
    } catch {
      toast("Could not preview voice", "error");
      stopPlayback();
    }
  }

  function handleUse(v: { name: string }) {
    toast(`Select "${v.name}" in the TTS tab to use it`, "info");
  }

  async function handleDelete(id: string) {
    if (!confirm("Remove this voice from your library?")) return;
    try {
      const res = await fetch(`/api/inworld/voices/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not remove voice");
      toast("Voice removed", "success");
      queryClient.invalidateQueries({ queryKey: ["inworld-voices"] });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not remove voice", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your voices…"
            className="pl-9"
          />
        </div>
      </div>

      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          <Loader2 className="mx-auto h-4 w-4 animate-spin" /> Loading your voices…
        </p>
      ) : filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
          {allVoices.length === 0
            ? "No voices yet — clone one in the Clone tab."
            : "No voices match that search."}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((v) => (
            <div key={v.id} className="glass-card flex flex-col gap-3 rounded-xl p-4 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between">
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
                    {v.isOwned && (
                      <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-500 text-[10px] font-semibold">
                        <Check className="h-3 w-3" /> Yours
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Preview"
                    onClick={() => handlePreview(v)}
                    className="text-emerald-500 hover:text-emerald-500"
                  >
                    {playingId === v.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 pt-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => handleUse(v)}
                >
                  <Headphones className="h-4 w-4" /> Use in TTS
                </Button>
                <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => handleDelete(v.id)}>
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