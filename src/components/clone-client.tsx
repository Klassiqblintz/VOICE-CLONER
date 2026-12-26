"use client";

import { useState } from "react";
import { AudioRecorder } from "@/components/audio-recorder";
import { UploadZone } from "@/components/upload-zone";
import { VoiceCard } from "@/components/voice-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "@/store/toast";
import { useVoices } from "@/hooks/use-voices";
import type { UploadedSample } from "@/lib/client-storage";
import { cn } from "@/lib/utils";
import "./clone-client.css";
import {
  Loader2,
  Plus,
  Mic,
  MicOff,
  Info,
  X,
  CheckSquare,
  Square,
  Download,
  Trash2,
  Headphones,
  Settings,
  Sparkles,
  Layers,
  FileAudio,
  Upload,
  Activity,
  CheckCircle,
} from "lucide-react";

type Tab = "clone" | "voices";
type CloneMode = "instant" | "professional";

const MODE_INFO: Record<
  CloneMode,
  { title: string; description: string; details: string[]; icon: typeof Sparkles }
> = {
  instant: {
    title: "Instant Voice Cloning",
    description:
      "Create a voice clone in seconds from a short audio sample. Best for quick prototypes and testing.",
    details: [
      "Processes in seconds",
      "Requires 10–120 seconds of audio",
      "Good for demos and quick iterations",
      "Powered by fast training",
    ],
    icon: Sparkles,
  },
  professional: {
    title: "Professional Voice Cloning",
    description:
      "Higher fidelity clone with longer training time. Better quality for production use.",
    details: [
      "Training takes 5–30 minutes",
      "Requires 10–120 seconds of audio",
      "Superior naturalness and consistency",
      "Powered by professional training",
    ],
    icon: Layers,
  },
};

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
  const [cloneMode, setCloneMode] = useState<CloneMode>("instant");
  const [cloningProgress, setCloningProgress] = useState<{ stage: string; progress?: number } | null>(null);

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

  function handleAudioReady(upload: UploadedSample | null) {
    setSample(upload);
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
    setCloningProgress({ stage: "Uploading sample…", progress: 10 });
    try {
      const res = await fetch("/api/inworld/clone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          samplePath: sample.samplePath,
          type: cloneMode,
        }),
        signal: AbortSignal.timeout(180_000),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast(json.error ?? "Voice cloning failed", "error");
        setCloningProgress(null);
        return;
      }

      if (cloneMode === "professional" && json.id) {
        setCloningProgress({ stage: "Professional training started…", progress: 25 });
        await pollProfessionalClone(json.id);
      } else {
        setCloningProgress({ stage: "Voice created successfully", progress: 100 });
      }

      toast(`Voice "${json.title}" created${cloneMode === "professional" ? " — training in background" : " — starting training"}`, "success");
      setSample(null);
      setTitle("");
      setDescription("");
      setTab("voices");
      invalidate();
    } catch {
      toast("Network error while cloning", "error");
    } finally {
      setCloning(false);
      setTimeout(() => setCloningProgress(null), 3000);
    }
  }

  async function pollProfessionalClone(jobId: string) {
    const maxAttempts = 180;
    let attempt = 0;
    while (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 10_000));
      try {
        const res = await fetch(`/api/inworld/clone/pro/${jobId}`, { signal: AbortSignal.timeout(30_000) });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error ?? "Poll failed");

        if (json.status === "completed") {
          setCloningProgress({ stage: "Professional clone complete", progress: 100 });
          invalidate();
          break;
        }
        if (json.status === "failed") {
          toast("Professional cloning failed", "error");
          break;
        }
        const progress = 25 + Math.min(70, attempt * 0.4);
        setCloningProgress({ stage: json.message ?? "Training in progress…", progress });
      } catch {
        // Ignore polling errors, continue
      }
      attempt++;
    }
  }

  return (
    <main className="clone-root mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      {/* Page Introduction */}
      <div className="mb-8 animate-fade-up">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/20 text-primary">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Voice Cloning</h1>
            <p className="text-sm text-muted-foreground">Create custom AI voices from your audio samples</p>
          </div>
        </div>
        <div className="clone-card rounded-xl p-4 md:p-6 border-border/50">
          <p className="text-muted-foreground text-sm leading-relaxed">
            Upload or record a voice sample (10&ndash;120 seconds) and choose a cloning mode.
            Instant cloning delivers a usable voice in seconds; Professional cloning trains a
            higher-fidelity model over several minutes. All voices are private to your account.
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)} className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-md mb-6">
          <TabsTrigger value="clone">
            <Plus className="h-4 w-4 mr-2" /> Create Voice
          </TabsTrigger>
          <TabsTrigger value="voices">
            <Headphones className="h-4 w-4 mr-2" /> My Voices
            {voices && voices.length > 0 && (
              <span className="ml-2 flex h-5 items-center rounded-full bg-primary/20 px-2 text-xs font-medium text-primary">
                {voices.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* CLONE TAB */}
        <TabsContent value="clone" className="space-y-6 animate-fade-up">
          {/* Mode Selection */}
          <div className="clone-card rounded-xl p-4 border-border/50">
            <h3 className="clone-section-title mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Cloning Mode
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(Object.keys(MODE_INFO) as CloneMode[]).map((mode) => {
                const info = MODE_INFO[mode];
                const ModeIcon = info.icon;
                const isActive = cloneMode === mode;
                return (
                  <button
                    key={mode}
                    onClick={() => setCloneMode(mode)}
                    className={cn(
                      "clone-mode-card relative p-4 text-left transition-all duration-200 rounded-xl",
                      isActive
                        ? "border-primary bg-primary/10 shadow-lg shadow-primary/10"
                        : "border-border bg-card/50 hover:border-border-strong hover:bg-muted/50"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                          isActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                        )}
                      >
                        <ModeIcon className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className={cn("font-medium", isActive ? "text-foreground" : "text-muted-foreground")}>
                          {info.title}
                        </h4>
                        <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{info.description}</p>
                        <ul className="mt-2 space-y-1 text-xs text-muted-foreground/80">
                          {info.details.map((detail, i) => (
                            <li key={i} className="flex items-center gap-1.5">
                              <CheckCircle
                                className={cn(
                                  "h-3 w-3 flex-shrink-0",
                                  isActive ? "text-primary" : "text-muted-foreground/50"
                                )}
                              />
                              {detail}
                            </li>
                          ))}
                        </ul>
                      </div>
                      {isActive && (
                        <div className="absolute inset-0 border-2 border-primary rounded-xl pointer-events-none" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Audio Input Area */}
          <div className="clone-card rounded-xl p-4 md:p-6 border-border/50">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Audio Sample</h3>
              <Badge variant={sample ? "success" : "outline"} className="text-xs">
                {sample ? "Sample ready" : "No sample"}
              </Badge>
            </div>

            <div className="space-y-4">
              <Tabs defaultValue="upload" className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-4">
                  <TabsTrigger value="upload">
                    <Upload className="h-4 w-4 mr-2" /> Upload
                  </TabsTrigger>
                  <TabsTrigger value="record">
                    <Mic className="h-4 w-4 mr-2" /> Record
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="upload">
                  <UploadZone onAudioReady={handleAudioReady} />
                </TabsContent>

                <TabsContent value="record">
                  <AudioRecorder onAudioReady={handleAudioReady} />
                </TabsContent>
              </Tabs>

              {sample && (
                <div className="clone-card-strong rounded-lg p-4 border-border/50 animate-fade-up">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-primary">
                      <FileAudio className="h-6 w-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{sample.fileName}</p>
                      <p className="text-sm text-muted-foreground">
                        {(sample.size / 1024 / 1024).toFixed(2)} MB &middot; Ready for{" "}
                        {MODE_INFO[cloneMode].title.toLowerCase()}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleAudioReady(null)}
                      aria-label="Remove sample"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Activity className="h-3.5 w-3.5 flex-shrink-0" />
                <span>
                  Supported formats: MP3, WAV, M4A, MP4, OGG, WebM, AAC, FLAC, OPUS &middot; Max 100 MB
                </span>
              </div>
            </div>
          </div>

          {/* Voice Configuration */}
          <div className="clone-card rounded-xl p-4 md:p-6 border-border/50">
            <h3 className="mb-4 font-semibold flex items-center gap-2">
              <Settings className="h-4 w-4 text-muted-foreground" />
              Voice Configuration
            </h3>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="voice-title" className="text-sm font-medium">
                  Voice Title <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="voice-title"
                  placeholder="e.g. My Narration Voice"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                  disabled={cloning}
                  className="text-base"
                />
                <p className="text-xs text-muted-foreground">{title.length}/80 characters</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="voice-desc" className="text-sm font-medium">
                  Description (optional)
                </Label>
                <Input
                  id="voice-desc"
                  placeholder="What do you plan to use this voice for?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={200}
                  disabled={cloning}
                  className="text-base"
                />
                <p className="text-xs text-muted-foreground">{description.length}/200 characters</p>
              </div>
              {showQualityTip && (
                <div className="flex items-start gap-2 rounded-lg bg-primary/10 border border-primary/20 p-3">
                  <Info className="h-4 w-4 flex-shrink-0 mt-0.5 text-primary" />
                  <div className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">Quality tip:</span> For best results,
                    use a clean recording with minimal background noise, consistent microphone
                    distance, and natural speaking pace.
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-2 h-6 px-2 text-xs"
                      onClick={() => setShowQualityTip(false)}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Create Button & Progress */}
          <div className="clone-card rounded-xl p-4 md:p-6 border-border/50">
            {cloningProgress ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  <div>
                    <p className="font-medium">{cloningProgress.stage}</p>
                    <p className="text-sm text-muted-foreground">
                      {cloneMode === "professional"
                        ? "This may take 5–30 minutes. You can navigate away and check back later."
                        : "Creating your voice clone…"}
                    </p>
                  </div>
                </div>
                <div className="clone-progress-bar h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="clone-progress-fill h-full transition-all duration-500"
                    style={{ width: `${cloningProgress.progress ?? 0}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  {cloningProgress.progress !== undefined
                    ? `${Math.round(cloningProgress.progress)}% complete`
                    : "Processing…"}
                </p>
              </div>
            ) : (
              <Button
                className="w-full"
                size="lg"
                onClick={createClone}
                disabled={!sample || !title.trim()}
              >
                {!sample ? (
                  "Add a sample to clone"
                ) : cloning ? (
                  "Creating voice clone…"
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Create {MODE_INFO[cloneMode].title.split(" ")[0]} Voice Clone
                  </>
                )}
              </Button>
            )}

            {!cloning && !cloningProgress && !sample && (
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Upload or record a sample above to enable cloning
              </p>
            )}
          </div>
        </TabsContent>

        {/* VOICES TAB */}
        <TabsContent value="voices" className="animate-fade-up">
          <div className="clone-card min-h-[400px] rounded-xl p-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <h3 className="flex items-center gap-2 font-medium">
                <Headphones className="h-4 w-4 text-muted-foreground" />
                Your Voices
                {voices && <span className="text-xs text-muted-foreground">({voices.length})</span>}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                {selectMode ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setSelected(allSelected ? new Set() : new Set(voices?.map((v) => v.id) ?? []))
                      }
                      disabled={busy}
                    >
                      {allSelected ? (
                        <Square className="mr-1.5 h-3.5 w-3.5" />
                      ) : (
                        <CheckSquare className="mr-1.5 h-3.5 w-3.5" />
                      )}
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
                      disabled={busy || selected.size === 0}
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
            </div>

            {isLoading && (
              <div className="flex items-center justify-center py-16 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading voices&hellip;
              </div>
            )}
            {isError && (
              <p className="py-16 text-center text-sm text-destructive">Could not load your voices.</p>
            )}
            {!isLoading && !isError && voices?.length === 0 && (
              <div className="flex flex-col items-center justify-center gap-3 py-16 text-center clone-empty-state">
                <MicOff className="h-10 w-10 text-muted-foreground/40 clone-empty-icon" />
                <p className="text-sm text-muted-foreground">
                  No voices yet. Record or upload a sample and clone your first voice.
                </p>
                <Button variant="secondary" size="sm" onClick={() => setTab("clone")}>
                  <Plus className="h-3.5 w-3.5 mr-1.5" /> Create your first voice
                </Button>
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
        </TabsContent>
      </Tabs>
    </main>
  );
}
