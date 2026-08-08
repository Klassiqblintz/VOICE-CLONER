"use client";

import { useRef, useState } from "react";
import { Sparkles, Loader2, AlertTriangle, Wand2, Radio } from "lucide-react";
import { useStudio } from "@/store/studio";
import { useVoices } from "@/hooks/use-voices";
import { stripTags } from "@/lib/tags";
import { toast } from "@/store/toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { WaveformPlayer } from "@/components/studio/waveform-player";
import { EmotionTagChips } from "@/components/studio/emotion-chips";

export function StudioClient() {
  const studio = useStudio();
  const { data: voices, isLoading: voicesLoading } = useVoices();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("Hello world [excited] welcome to Klassiq-Klones!");

  const sortedVoices = [...(voices ?? [])];
  const selectedVoice = sortedVoices.find((v) => v.id === studio.voiceId);

  function insertEmotion(tag: string) {
    const el = textareaRef.current;
    if (!el) {
      setText((t) => t + tag);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = text.slice(0, start) + tag + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + tag.length;
      el.setSelectionRange(pos, pos);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  function handleTagModeChange(checked: boolean) {
    studio.set("tagMode", checked);
    if (!checked) {
      toast("Tag mode off — emotion tags stripped before sending", "info");
    }
  }

  async function generate() {
    if (!text.trim()) {
      toast("Type something to synthesize", "error");
      return;
    }
    if (!studio.voiceId) {
      toast("Select a voice first", "error");
      return;
    }
    if (studio.status === "generating") return;

    studio.resetGeneration();
    studio.setStatus("generating");

    const payloadText = studio.tagMode ? text : stripTags(text);

    try {
      const res = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: payloadText,
          reference_id: selectedVoice?.fishModelId,
          speed: studio.speed,
          volume: studio.volume,
          normalize_loudness: studio.normalizeLoudness,
          normalize: studio.normalize,
          model: studio.model,
        }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "Generation failed");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      studio.setGeneratedUrl(url);
      toast("Audio generated successfully", "success");
    } catch (err) {
      studio.setStatus("error");
      const message = err instanceof Error ? err.message : "Generation failed";
      studio.setErrorMessage(message);
      toast(message, "error");
    }
  }

  const canGenerate =
    text.trim().length > 0 && Boolean(studio.voiceId) && studio.status !== "generating";

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <Sparkles className="h-7 w-7 text-purple-400" /> Generation Studio
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Fine-tune prosody, inject emotion tags, and generate studio-quality speech with your
          cloned voices.
        </p>
      </div>

      {!studio.voiceId && sortedVoices.length === 0 && !voicesLoading && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <p className="text-sm text-amber-200">
            You don&apos;t have any cloned voices yet.{" "}
            <a href="/clone" className="font-medium text-amber-300 underline">
              Clone your first voice
            </a>{" "}
            before using the studio.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* ---------- LEFT PANEL: Speech Controls ---------- */}
        <aside className="space-y-5">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <Radio className="h-4 w-4 text-purple-400" /> Speech Controls
            </h2>

            <div className="space-y-2">
              <Label htmlFor="model">Model</Label>
              <Select
                id="model"
                value={studio.model}
                onChange={(e) =>
                  studio.set("model", e.target.value as "s2.1-pro" | "s2.1-pro-free")
                }
              >
                <option value="s2.1-pro">s2.1-pro (production)</option>
                <option value="s2.1-pro-free">s2.1-pro-free (free tier)</option>
              </Select>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <Wand2 className="h-4 w-4 text-emerald-400" /> Active Voice
            </h2>
            <Select
              value={studio.voiceId}
              onChange={(e) => studio.set("voiceId", e.target.value)}
              disabled={voicesLoading || sortedVoices.length === 0}
            >
              <option value="" disabled>
                {voicesLoading ? "Loading voices…" : "Select a cloned voice"}
              </option>
              {sortedVoices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title}
                </option>
              ))}
            </Select>
            {selectedVoice && (
              <p className="mt-2 break-all text-xs text-muted-foreground">
                reference_id:{" "}
                <span className="font-mono text-purple-400">{selectedVoice.fishModelId}</span>
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-4 font-semibold">Audio Controls</h2>

            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="volume">Volume</Label>
                  <span className="text-xs font-medium text-muted-foreground">
                    {studio.volume > 0 ? "+" : ""}
                    {studio.volume} dB
                  </span>
                </div>
                <Slider
                  id="volume"
                  min={-20}
                  max={10}
                  step={1}
                  value={studio.volume}
                  onValueChange={(v) => studio.set("volume", v)}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="speed">Speed</Label>
                  <span className="text-xs font-medium text-muted-foreground">
                    {studio.speed.toFixed(2)}x
                  </span>
                </div>
                <Slider
                  id="speed"
                  min={0.5}
                  max={2}
                  step={0.05}
                  value={studio.speed}
                  onValueChange={(v) => studio.set("speed", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="loudness">Loudness normalization</Label>
                  <p className="text-xs text-muted-foreground">prosody.normalize_loudness</p>
                </div>
                <Switch
                  id="loudness"
                  checked={studio.normalizeLoudness}
                  onCheckedChange={(c) => studio.set("normalizeLoudness", c)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="normalize">Text normalization</Label>
                  <p className="text-xs text-muted-foreground">normalize</p>
                </div>
                <Switch
                  id="normalize"
                  checked={studio.normalize}
                  onCheckedChange={(c) => studio.set("normalize", c)}
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-purple-500/30 bg-purple-500/5 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold">Tag Compatible Mode</h2>
              <Switch checked={studio.tagMode} onCheckedChange={handleTagModeChange} />
            </div>
            {studio.tagMode && (
              <p className="mb-3 text-xs text-muted-foreground">
                Emotion tags are parsed inline — s2.1-pro natural-language expressions.
              </p>
            )}
            <EmotionTagChips disabled={!studio.tagMode} onInsert={insertEmotion} />
          </section>
        </aside>

        {/* ---------- RIGHT PANEL: Text Canvas & Player ---------- */}
        <div className="space-y-5">
          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Text Canvas</h2>
              <span className="text-xs text-muted-foreground">{text.length} chars</span>
            </div>
            <Textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type the text you want to speak… Use [whisper], [excited], [laugh] for expression."
              className="min-h-[220px] text-base"
              maxLength={5000}
            />
            <div className="mt-4 flex items-center gap-3">
              <Button
                size="lg"
                className="flex-1"
                onClick={generate}
                disabled={!canGenerate}
                loading={studio.status === "generating"}
              >
                {studio.status === "generating" ? "Generating…" : "Generate Speech"}
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  setText("");
                  textareaRef.current?.focus();
                  studio.resetGeneration();
                }}
              >
                Clear
              </Button>
            </div>
            {studio.status === "error" && studio.error && (
              <p className="mt-3 text-sm text-red-400">{studio.error}</p>
            )}
          </section>

          {studio.generatedUrl && (
            <WaveformPlayer
              audioUrl={studio.generatedUrl}
              fileName={`klassiq-${selectedVoice?.title?.toLowerCase().replace(/\s+/g, "-") ?? "voice"}.mp3`}
            />
          )}

          {!studio.generatedUrl && studio.status !== "generating" && (
            <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-center">
              <Sparkles className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                Your generated audio will appear here as a waveform.
              </p>
            </div>
          )}
          {studio.status === "generating" && (
            <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 rounded-2xl border border-purple-500/30 bg-purple-500/5 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-purple-400" />
              <p className="text-sm text-purple-300">Synthesizing your audio stream…</p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}