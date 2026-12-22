"use client";

import { useState, useCallback } from "react";
import { AudioRecorder } from "@/components/audio-recorder";
import { UploadZone } from "@/components/upload-zone";
import { VoiceCard } from "@/components/voice-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/store/toast";
import { useVoices } from "@/hooks/use-voices";
import type { UploadedSample } from "@/lib/client-storage";
import { Loader2, Plus, Mic, MicOff, Info, X, CheckSquare, Square, Download, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = "clone" | "voices";

export function CloneClient() {
  const { data: voices, isLoading, isError, deleteVoice, invalidate } = useVoices();
  const [sample, setSample] = useState<UploadedSample | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cloning, setCloning] = useState(false);
  const [showQualityTip, setShowQualityTip] = useState(true);
  const [tab, setTab] = useState<Tab>("clone");
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const allSelected = (voices?.length ?? 0) > 0 && selected.size === (voices?.length ?? 0);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function exitSelectMode() {
    setSelectMode(false);
    setSelected(new Set());
  }

  async function handleBulkDelete() {
    if (selected.size === 0) return;
    if (!confirm(`Delete ${selected.size} voice${selected.size > 1 ? "s" : ""}? This also removes their generation history and presets.`))
      return;
    setBusy(true);
    try {
      const res = await fetch("/api/voices/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selected] }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error ?? "Could not delete voices", "error");
        return;
      }
      toast(`Deleted ${json.deleted} voice${json.deleted > 1 ? "s" : ""}`, "success");
      exitSelectMode();
      invalidate();
    } catch {
      toast("Network error while deleting", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleExport() {
    if (selected.size === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/voices/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selected] }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error ?? "Could not export voices", "error");
        return;
      }
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `klassiq-voices-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast(`Exported ${json.count} voice${json.count > 1 ? "s" : ""}`, "success");
    } catch {
      toast("Network error while exporting", "error");
    } finally {
      setBusy(false);
    }
  }

  const handleAudioReady = useCallback((upload: UploadedSample | null) => {
    setSample(upload);
  }, []);

  async function createClone() {
    if (!sample) {
      toast("Add an audio sample first — record or upload one", "error");
      return;
    }
    if (!title.trim()) {
      toast("Give your voice a title", "error");
      return;
    }

    setCloning(true);
    try {
      const res = await fetch("/api/voices/clone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          samplePath: sample.samplePath,
        }),
        signal: AbortSignal.timeout(180_000),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast(json.error ?? "Voice cloning failed", "error");
        return;
      }

      toast(`Voice "${json.title}" created — starting training`, "success");
      setSample(null);
      setTitle("");
      setDescription("");
      setTab("voices");
      invalidate();
    } catch {
      toast("Network error while cloning", "error");
    } finally {
      setCloning(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground">
            <Mic className="h-5 w-5 text-background" />
          </span>{" "}
          Instant Voice Cloning
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Record or upload a clean 10 second to 2 minute sample of your voice. Fast-mode training
          makes the clone usable almost immediately.
        </p>
      </div>

      {showQualityTip && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-foreground bg-background p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-foreground" />
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Cloned voice sounds hollow or &quot;roomy&quot;?</p>
            <p className="mt-1">
              Samples taken from video often carry background music, room echo, and compression.
              Fast-mode cloning reproduces that room tone on every generation. For the best clone:
              use a clean, speech-only recording (30–60s), close to the mic, in a quiet room with no
              echo or music.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowQualityTip(false)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Dismiss quality tip"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mb-6 flex gap-1 rounded-xl border border-border bg-muted/60 p-1">
        <button
          onClick={() => setTab("clone")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-colors",
            tab === "clone"
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Plus className="h-4 w-4" /> Clone a Voice
        </button>
        <button
          onClick={() => setTab("voices")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-colors",
            tab === "voices"
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Mic className="h-4 w-4" /> Your Voices
          {voices && voices.length > 0 && (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                tab === "voices" ? "bg-background/20 text-background" : "bg-muted text-muted-foreground"
              )}
            >
              {voices.length}
            </span>
          )}
        </button>
      </div>

      {tab === "clone" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-5">
            <AudioRecorder onAudioReady={handleAudioReady} />
            <UploadZone onAudioReady={handleAudioReady} />
          </div>

          <div className="glass-card rounded-2xl p-5">
            <h3 className="mb-4 flex items-center gap-2 font-medium">
              <Plus className="h-4 w-4 text-muted-foreground" /> Clone Details
            </h3>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="voice-title">Voice title</Label>
                <Input
                  id="voice-title"
                  placeholder="e.g. My Narration Voice"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                  disabled={cloning}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="voice-desc">Description (optional)</Label>
                <Input
                  id="voice-desc"
                  placeholder="What do you plan to use this voice for?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={200}
                  disabled={cloning}
                />
              </div>
              <Button
                className="w-full"
                size="lg"
                onClick={createClone}
                loading={cloning}
                disabled={!sample || !title.trim()}
              >
                {!sample ? (
                  <>
                    <MicOff className="h-4 w-4" /> Add a sample to clone
                  </>
                ) : cloning ? (
                  "Cloning your voice…"
                ) : (
                  "Create Voice Clone"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {tab === "voices" && (
        <div className="glass-card min-h-[400px] rounded-2xl p-4">
          <h3 className="mb-3 flex items-center gap-2 font-medium">
            <Mic className="h-4 w-4 text-muted-foreground" /> Your Voices
            {voices && <span className="text-xs text-muted-foreground">({voices.length})</span>}
          </h3>

          {!isLoading && !isError && voices && voices.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {selectMode ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setSelected(allSelected ? new Set() : new Set(voices.map((v) => v.id)))
                    }
                    disabled={busy}
                  >
                    {allSelected ? <Square className="mr-1.5 h-3.5 w-3.5" /> : <CheckSquare className="mr-1.5 h-3.5 w-3.5" />}
                    {allSelected ? "Clear all" : "Select all"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExport}
                    disabled={busy || selected.size === 0}
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Export ({selected.size})
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleBulkDelete}
                    loading={busy}
                    disabled={selected.size === 0}
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Delete ({selected.size})
                  </Button>
                  <Button variant="ghost" size="sm" onClick={exitSelectMode} disabled={busy}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setSelectMode(true)}>
                  <CheckSquare className="mr-1.5 h-3.5 w-3.5" />
                  Select multiple
                </Button>
              )}
            </div>
          )}

          {isLoading && (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading voices…
            </div>
          )}
          {isError && (
            <p className="py-16 text-center text-sm text-destructive">Could not load your voices.</p>
          )}
          {!isLoading && !isError && voices?.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <MicOff className="h-10 w-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                No voices yet. Record or upload a sample and clone your first voice.
              </p>
            </div>
          )}
          {!isLoading && !isError && voices && voices.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {voices.map((voice) => (
                <VoiceCard
                  key={voice.id}
                  voice={voice}
                  onDelete={deleteVoice.mutate}
                  deleting={deleteVoice.isPending && deleteVoice.variables === voice.id}
                  selectMode={selectMode}
                  selected={selected.has(voice.id)}
                  onToggleSelect={toggleSelect}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}