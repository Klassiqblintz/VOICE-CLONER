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
import { Loader2, Plus, Mic, MicOff, Info, ExternalLink, X } from "lucide-react";

export function CloneClient() {
  const { data: voices, isLoading, isError, deleteVoice, invalidate } = useVoices();
  const [sample, setSample] = useState<UploadedSample | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cloning, setCloning] = useState(false);
  const [showQualityTip, setShowQualityTip] = useState(true);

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
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-blue-600/30 bg-blue-500/10 p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-500" />
          <div className="min-w-0 flex-1 text-sm text-blue-200/90">
            <p className="font-medium text-blue-100">Cloned voice sounds hollow or &quot;roomy&quot;?</p>
            <p className="mt-1">
              Samples taken from video often carry background music, room echo, and compression.
              Fast-mode cloning reproduces that room tone on every generation. For the best clone:
              use a clean, speech-only recording (30–60s), close to the mic, in a quiet room with no
              echo or music.{" "}
              <a
                href="https://fadr.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-blue-300 underline underline-offset-2 hover:text-blue-100"
              >
                Clean this sample first (free) <ExternalLink className="h-3.5 w-3.5" />
              </a>
              {" "}to strip the room and music before cloning.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowQualityTip(false)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-blue-300 transition-colors hover:bg-blue-500/20 hover:text-blue-100"
            aria-label="Dismiss quality tip"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-5">
          <AudioRecorder onAudioReady={handleAudioReady} />
          <UploadZone onAudioReady={handleAudioReady} />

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

        <div className="glass-card min-h-[400px] rounded-2xl p-5">
          <h3 className="mb-4 flex items-center gap-2 font-medium">
            <Mic className="h-4 w-4 text-muted-foreground" /> Your Voices
            {voices && <span className="text-xs text-muted-foreground">({voices.length})</span>}
          </h3>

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
            <div className="grid gap-4 sm:grid-cols-2">
              {voices.map((voice) => (
                <VoiceCard
                  key={voice.id}
                  voice={voice}
                  onDelete={deleteVoice.mutate}
                  deleting={deleteVoice.isPending && deleteVoice.variables === voice.id}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}