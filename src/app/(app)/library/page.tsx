"use client";

import { useState } from "react";
import { Mic, Search, Library, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useVoices } from "@/hooks/use-voices";
import { VoiceCard } from "@/components/voice-card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type StateFilter = "all" | "trained" | "training" | "failed";

export default function VoiceLibraryPage() {
  const { data: voices = [], isLoading, deleteVoice } = useVoices();
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");

  const filtered = voices.filter((v) => {
    const q = query.trim().toLowerCase();
    if (q && !v.title.toLowerCase().includes(q) && !(v.description ?? "").toLowerCase().includes(q)) {
      return false;
    }
    if (stateFilter !== "all") {
      const isTrained = v.state === "trained";
      const isTraining = v.state === "created" || v.state === "training";
      const isFailed = v.state === "failed" || v.state === "error";
      if (stateFilter === "trained" && !isTrained) return false;
      if (stateFilter === "training" && !isTraining) return false;
      if (stateFilter === "failed" && !isFailed) return false;
    }
    return true;
  });

  const trainedCount = voices.filter((v) => v.state === "trained").length;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center gap-3">
        <Link
          href="/dashboard"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:bg-muted"
          aria-label="Back to dashboard"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground">
            <Library className="h-5 w-5 text-background" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Voice Library</h1>
            <p className="text-sm text-muted-foreground">
              {voices.length} voice{voices.length === 1 ? "" : "s"} · {trainedCount} ready
            </p>
          </div>
        </div>
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search voices by name or description…"
            className="pl-9"
            aria-label="Search voices"
          />
        </div>
        <div className="flex gap-1.5">
          {(["all", "trained", "training", "failed"] as StateFilter[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStateFilter(s)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition-colors",
                stateFilter === s
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass-card h-32 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <Mic className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p className="text-sm font-medium">
            {voices.length === 0 ? "No voices yet" : "No voices match your filters"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {voices.length === 0
              ? "Clone your first voice to see it here."
              : "Try a different search or filter."}
          </p>
          {voices.length === 0 && (
            <Link
              href="/clone"
              className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-foreground px-4 text-sm font-medium text-background hover:opacity-90"
            >
              Clone a voice
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((voice) => (
            <VoiceCard
              key={voice.id}
              voice={voice}
              onDelete={(id) => deleteVoice.mutate(id)}
              deleting={deleteVoice.isPending && deleteVoice.variables === voice.id}
            />
          ))}
        </div>
      )}
    </main>
  );
}
