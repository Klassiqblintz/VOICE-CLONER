"use client";

import { useState, useCallback, useMemo } from "react";
import { Search, Loader2, Check, Globe, Sparkles, Trash2, Play, Headphones, Mic, Filter, X } from "lucide-react";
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
  const [filterType, setFilterType] = useState<string>("all");

  const allVoices = useMemo(() => data?.voices ?? [], [data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let voices = allVoices;
    if (q) {
      voices = voices.filter((v) =>
        v.name.toLowerCase().includes(q) ||
        (v.description?.toLowerCase().includes(q) ?? false)
      );
    }
    if (filterType !== "all") {
      voices = voices.filter((v) => v.type === filterType);
    }
    return voices;
  }, [allVoices, query, filterType]);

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
      el.play();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not preview voice", "error");
      stopPlayback();
    }
  }

  const handleUse = (v: { id: string; name: string }) => {
    toast(`Select "${v.name}" in the TTS tab to use`, "info");
  };

  const handleDelete = (id: string) => {
    const voice = allVoices.find((v) => v.id === id);
    if (confirm(`Delete "${voice?.name}"?`)) {
      queryClient.invalidateQueries({ queryKey: ["inworld-voices"] });
      toast("Voice deleted", "success");
    }
  };

  const clearFilters = () => {
    setQuery("");
    setFilterType("all");
  };

  const types = ["instant", "professional", "designed"];
  const hasFilters = query || filterType !== "all";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
        <p className="ml-2">Loading voices…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search and filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search voices, names, languages…"
            className="h-10 pl-10 pr-10 text-sm rounded-xl border-border bg-background/50"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="h-10 px-3 py-2 text-sm rounded-xl border-border bg-background/50 text-foreground"
            aria-label="Filter by type"
          >
            <option value="all">All Types</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </div>

        {hasFilters && (
          <button
            onClick={clearFilters}
            className="h-10 px-3 py-2 text-sm rounded-xl border-border bg-background/50 text-muted-foreground hover:text-foreground"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Results count */}
      <p className="text-sm text-muted-foreground">
        {filtered.length} voice{filtered.length !== 1 ? "s" : ""} found
        {query && <span className="ml-2 text-violet-400">for &quot;{query}&quot;</span>}
        {filterType !== "all" && <span className="ml-2 text-violet-400">({filterType})</span>}
      </p>

      {/* Grouped voice cards */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <Mic className="h-10 w-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">
            {query || filterType !== "all"
              ? "No voices match your search. Try adjusting filters."
              : "No voices yet. Clone or design your first voice to get started."}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {["instant", "professional", "designed"].map((type) => {
            const group = filtered.filter((v) => v.type === type);
            if (group.length === 0) return null;
            return (
              <div key={type} className="mb-6 last:mb-0">
                <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] text-violet-400">
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px]">{group.length}</span>
                </h3>
                <ul className="space-y-3">
                  {group.map((v) => (
                    <li
                      key={v.id}
                      className="group flex items-start gap-4 rounded-xl border border-border bg-background/50 p-4 border-l-4 border-violet-600 transition-colors hover:border-strong"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <Mic className="h-4 w-4 text-violet-400 shrink-0" />
                          <p className="truncate text-sm font-semibold">{v.name}</p>
                          {v.language && (
                            <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px]">
                              <Globe className="h-3 w-3" /> {getLanguageLabel(v.language)}
                            </span>
                          )}
                          <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px]">
                            <Sparkles className="h-3 w-3" /> {v.type}
                          </span>
                          {v.isOwned && (
                            <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-500 text-[10px] font-semibold">
                              <Check className="h-3 w-3" /> Yours
                            </span>
                          )}
                        </div>
                        <p className="line-clamp-2 text-xs text-muted-foreground">{v.description}</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Preview"
                          onClick={() => handlePreview(v)}
                          className="text-emerald-500 hover:text-emerald-500 h-10 w-10"
                        >
                          {playingId === v.id ? (
                            <Loader2 className="h-5 w-5 animate-spin" />
                          ) : (
                            <Play className="h-5 w-5" />
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleUse(v)}
                          className="h-10 gap-2"
                        >
                          <Headphones className="h-4 w-4" /> Use
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Delete"
                          onClick={() => handleDelete(v.id)}
                          className="text-destructive hover:text-destructive h-10 w-10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
