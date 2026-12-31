"use client";

import { useRef, useState, useMemo } from "react";
import { Loader2, AlertTriangle, Wand2, Radio, Check, History, FileText, Download, Trash2, Play, Pause, SlidersHorizontal, Link2, Save, RefreshCw, ChevronDown, Mic, Sparkles, X, Search, Layers } from "lucide-react";
import { useStudio } from "@/store/studio";
import { useVoices } from "@/hooks/use-voices";
import { useGenerations, type Generation } from "@/hooks/use-generations";
import { usePresets, type Preset } from "@/hooks/use-presets";
import { useScripts, type Script } from "@/hooks/use-scripts";
import { stripTags } from "@/lib/tags";
import { intensifyTags } from "@/lib/tags";
import { autoTag } from "@/lib/auto-tag";
import { mergeSegments } from "@/lib/merge-audio";
import { toast } from "@/store/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { WaveformPlayer } from "@/components/studio/waveform-player";
import { EmotionTagChips } from "@/components/studio/emotion-chips";
import { formatDateTime, cn } from "@/lib/utils";

type Tab = "canvas" | "history";

function parseScript(text: string): { text: string; voiceName: string | null }[] {
  const segments: { text: string; voiceName: string | null }[] = [];
  let currentVoice: string | null = null;
  const parts = text.split(/(\[voice:\s*[^\]]+\])/);
  for (const part of parts) {
    if (!part) continue;
    const m = part.match(/^\[voice:\s*([^\]]+)\]$/);
    if (m) {
      currentVoice = m[1].trim();
      continue;
    }
    const cleaned = part.trim();
    if (cleaned) segments.push({ text: cleaned, voiceName: currentVoice });
  }
  return segments;
}

/* ---------- helpers ---------- */

function groupGenerationsByDate(gens: Generation[]) {
  const groups: { label: string; items: Generation[] }[] = [];
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const todayStart = startOfDay(now);
  const yesterdayStart = todayStart - 86_400_000;
  const weekStart = todayStart - 7 * 86_400_000;

  const buckets: Record<string, Generation[]> = { Today: [], Yesterday: [], "This week": [], Earlier: [] };
  for (const g of gens) {
    const t = new Date(g.createdAt).getTime();
    if (t >= todayStart) buckets.Today.push(g);
    else if (t >= yesterdayStart) buckets.Yesterday.push(g);
    else if (t >= weekStart) buckets["This week"].push(g);
    else buckets.Earlier.push(g);
  }
  for (const [label, items] of Object.entries(buckets)) {
    if (items.length > 0) groups.push({ label, items });
  }
  return groups;
}

function matchGeneration(g: Generation, q: string) {
  const query = q.toLowerCase().trim();
  if (!query) return true;
  if (g.voiceTitle.toLowerCase().includes(query)) return true;
  if (stripTags(g.text).toLowerCase().includes(query)) return true;
  if (g.model.toLowerCase().includes(query)) return true;
  return false;
}

/* ---------- collapsible section ---------- */

function Section({
  icon: Icon,
  step,
  title,
  hint,
  children,
  defaultOpen = true,
  className,
}: {
  icon: React.ElementType;
  step?: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={cn("glass-card overflow-hidden rounded-2xl", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-muted/30"
        aria-expanded={open}
      >
        {step && (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-foreground text-[11px] font-bold text-background">
            {step}
          </span>
        )}
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{title}</span>
          {hint && <span className="block truncate text-xs text-muted-foreground">{hint}</span>}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </button>
      {open && <div className="border-t border-border/60 px-5 py-4">{children}</div>}
    </section>
  );
}

export function StudioClient() {
  const studio = useStudio();
  const { data: voices, isLoading: voicesLoading } = useVoices();
  const generations = useGenerations();
  const presets = usePresets();
  const scripts = useScripts();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [tab, setTab] = useState<Tab>(() => {
    if (typeof window === "undefined") return "canvas";
    return new URLSearchParams(window.location.search).get("tab") === "history"
      ? "history"
      : "canvas";
  });
  const [text, setText] = useState("Hello world! [excited] Welcome to Klassiq-Klones.");
  const [batchMode, setBatchMode] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [keepSeparate, setKeepSeparate] = useState(false);
  const [merging, setMerging] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [scriptName, setScriptName] = useState("");
  const [selectedScriptId, setSelectedScriptId] = useState("");
  const [selectedPresetId, setSelectedPresetId] = useState("");
  const [historyQuery, setHistoryQuery] = useState("");

  const sortedVoices = [...(voices ?? [])];
  const selectedVoice = sortedVoices.find((v) => v.id === studio.voiceId);

  const scriptLineCount = useMemo(
    () => text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).length,
    [text]
  );

  const filteredHistory = useMemo(() => {
    const list = generations.data ?? [];
    return list.filter((g) => matchGeneration(g, historyQuery));
  }, [generations.data, historyQuery]);

  const groupedHistory = useMemo(() => groupGenerationsByDate(filteredHistory), [filteredHistory]);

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

  function handleAutoTag() {
    if (!text.trim()) {
      toast("Type something to auto-tag first", "info");
      return;
    }
    const result = autoTag(text);
    if (result.inserted === 0) {
      if (/\[[^\]\n]*\]/.test(text)) {
        toast("Text already looks tagged — no new tags to add", "info");
      } else {
        toast("No emotions detected in your text — insert tags from the chip library below", "info");
      }
      return;
    }
    setText(result.text);
    toast(`Auto-tagged ${result.inserted} spots (emotions + pauses)`, "success");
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

    if (batchMode) {
      await generateBatch();
      return;
    }

    studio.resetGeneration();
    studio.setStatus("generating");

    const payloadText = studio.tagMode ? text : stripTags(text);

    const tagCount = (text.match(/\[[^\]]*\]/g) ?? []).length;
    if (tagCount > 3) {
      toast(`Fish supports up to 3 emotion tags per request — you have ${tagCount}. Reduce them for best results.`, "info");
    }

    try {
      const res = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: studio.strongEmotions && studio.tagMode ? intensifyTags(payloadText) : payloadText,
          reference_id: selectedVoice?.id,
          speed: studio.speed,
          volume: studio.volume,
          normalize_loudness: studio.normalizeLoudness,
          normalize: studio.normalize,
          model: studio.model,
          variants: 2,
          temperature: studio.expressiveness,
        }),
        signal: AbortSignal.timeout(300_000),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "Generation failed");
      }

      const json = await res.json();
      const urls = await Promise.all(
        json.variants.map(async (v: { index: number; audioUrl: string }) => {
          const r = await fetch(v.audioUrl);
          if (!r.ok) throw new Error("Could not load a generated variant");
          return { index: v.index, url: URL.createObjectURL(await r.blob()) };
        })
      );
      studio.setVariants(urls, json.generationId as string);
      toast(
        json.partial
          ? `Generated ${urls.length}/2 variants — ${(json.warnings ?? [])[0]}`
          : "Generated 2 variants — pick your favorite",
        "success"
      );
      generations.invalidate();
    } catch (err) {
      studio.setStatus("error");
      const message = err instanceof Error ? err.message : "Generation failed";
      studio.setErrorMessage(message);
      toast(message, "error");
    }
  }

  async function generateBatch() {
    const hasVoiceMarkers = /\[voice:/i.test(text);
    const script = hasVoiceMarkers
      ? parseScript(text)
      : text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => ({ text: l, voiceName: null as string | null }));
    if (script.length === 0) {
      toast("Type at least one line to batch-generate", "error");
      return;
    }
    if (script.length > 20) {
      toast("Batch is limited to 20 segments — trim your text", "info");
      return;
    }

    studio.resetGeneration();
    studio.setStatus("generating");
    setBatchProgress({ done: 0, total: script.length });

    let succeeded = 0;
    const failures: string[] = [];
    const segmentIds: string[] = [];
    for (let i = 0; i < script.length; i++) {
      setBatchProgress({ done: i, total: script.length });
      const segment = script[i];
      const voiceForSegment = segment.voiceName
        ? (voices ?? []).find(
            (v) => v.title.toLowerCase().trim() === segment.voiceName!.toLowerCase().trim()
          )
        : selectedVoice;
      if (!voiceForSegment) {
        failures.push(`Voice "${segment.voiceName}" not found`);
        continue;
      }
      const payloadText = studio.tagMode ? segment.text : stripTags(segment.text);
      try {
        const res = await fetch("/api/tts/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: studio.strongEmotions && studio.tagMode ? intensifyTags(payloadText) : payloadText,
            reference_id: voiceForSegment.id,
            speed: studio.speed,
            volume: studio.volume,
            normalize_loudness: studio.normalizeLoudness,
            normalize: studio.normalize,
            model: studio.model,
            variants: 1,
            temperature: studio.expressiveness,
          }),
          signal: AbortSignal.timeout(300_000),
        });
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          throw new Error(json.error ?? "Generation failed");
        }
        const json = await res.json();
        if (typeof json.generationId === "string") segmentIds.push(json.generationId);
        succeeded++;
      } catch (err) {
        failures.push(err instanceof Error ? err.message : "Segment failed");
      }
    }

    setBatchProgress({ done: script.length, total: script.length });
    studio.setStatus("idle");
    generations.invalidate();

    if (succeeded === 0) {
      studio.setStatus("error");
      studio.setErrorMessage(failures[0] ?? "All segments failed");
      toast(failures[0] ?? "All segments failed", "error");
      return;
    }

    if (!keepSeparate && segmentIds.length > 0) {
      await mergeBatch(segmentIds, succeeded, failures);
      return;
    }

    if (failures.length > 0) {
      toast(`Generated ${succeeded} of ${script.length} segments — ${failures.length} failed`, "info");
    } else {
      toast(
        `Generated ${succeeded} ${succeeded === 1 ? "segment" : "segments"} — find them in your history`,
        "success"
      );
    }
  }

  async function mergeBatch(segmentIds: string[], succeeded: number, failures: string[]) {
    setMerging(true);
    try {
      const blobs: Blob[] = [];
      for (const id of segmentIds) {
        const res = await fetch(`/api/generations/${id}/audio?variant=0`);
        if (!res.ok) throw new Error("Could not download a segment for merging");
        blobs.push(await res.blob());
      }

      const merged = await mergeSegments(blobs);

      const prepare = await fetch("/api/generations/combine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ segmentIds, text, voiceId: studio.voiceId }),
      });
      const prepareJson = await prepare.json().catch(() => ({}));
      if (!prepare.ok) throw new Error(prepareJson.error ?? "Could not prepare the merge");

      const upload = await fetch(prepareJson.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": merged.mime },
        body: merged.blob,
        signal: AbortSignal.timeout(300_000),
      });
      if (!upload.ok) throw new Error("Could not upload the merged audio");

      const commit = await fetch("/api/generations/combine/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: prepareJson.path,
          segmentIds,
          text,
          voiceId: studio.voiceId,
          model: studio.model,
        }),
      });
      const commitJson = await commit.json().catch(() => ({}));
      if (!commit.ok) throw new Error(commitJson.error ?? "Could not finalize the merge");

      generations.invalidate();
      toast(
        failures.length > 0
          ? `Combined ${succeeded} of ${succeeded + failures.length} segments into one ${merged.extension.toUpperCase()} — ${failures.length} failed`
          : `Combined ${succeeded} ${succeeded === 1 ? "segment" : "segments"} into a single ${merged.extension.toUpperCase()}`,
        "success"
      );
    } catch (err) {
      toast(
        err instanceof Error ? `${err.message} — keeping separate files` : "Merge failed — keeping separate files",
        "info"
      );
    } finally {
      setMerging(false);
    }
  }

  function pickVariant(index: number) {
    studio.setSelectedVariant(index);
    if (studio.generationId) {
      generations.selectVariant.mutate({ id: studio.generationId, variant: index });
    }
    toast(`Variant ${index + 1} saved as your best`, "success");
  }

  function applyPreset(p: Preset) {
    studio.setAll({
      voiceId: p.voiceId,
      model: p.model as "s2.1-pro" | "s2.1-pro-free",
      speed: p.speed,
      volume: p.volume,
      normalizeLoudness: p.normalizeLoudness,
      normalize: p.normalize,
      tagMode: p.tagMode,
      strongEmotions: p.strongEmotions,
      expressiveness: p.expressiveness,
    });
    if (p.tags && p.tags.length > 0) {
      setText((t) => {
        const existing = new Set(t.match(/\[[^\]]+\]/g) ?? []);
        const missing = p.tags!.filter((tag) => !existing.has(tag));
        return missing.length > 0 ? `${t} ${missing.join(" ")}` : t;
      });
    }
    setSelectedPresetId(p.id);
    toast(`Preset "${p.name}" applied`, "success");
  }

  function handleDeletePreset(id: string, name: string) {
    if (confirm(`Delete preset "${name}"?`)) {
      presets.deletePreset.mutate(id, {
        onSuccess: () => {
          toast(`Preset "${name}" deleted`, "success");
          setSelectedPresetId((cur) => (cur === id ? "" : cur));
        },
        onError: () => toast("Could not delete preset", "error"),
      });
    }
  }

  function savePreset() {
    if (!presetName.trim()) {
      toast("Name your preset first", "error");
      return;
    }
    if (!studio.voiceId) {
      toast("Select a voice before saving a preset", "error");
      return;
    }
    const usedTags = Array.from(new Set(text.match(/\[[^\]]+\]/g) ?? []));
    presets.savePreset.mutate(
      {
        name: presetName.trim(),
        voiceId: studio.voiceId,
        model: studio.model,
        speed: studio.speed,
        volume: studio.volume,
        normalizeLoudness: studio.normalizeLoudness,
        normalize: studio.normalize,
        tagMode: studio.tagMode,
        strongEmotions: studio.strongEmotions,
        expressiveness: studio.expressiveness,
        tags: usedTags,
      },
      {
        onSuccess: (p) => {
          setPresetName("");
          toast(`Preset "${p.name}" saved`, "success");
        },
        onError: (e) =>
          toast(e instanceof Error ? e.message : "Failed to save preset", "error"),
      }
    );
  }

  function applyScript(sc: Script) {
    setText(sc.text);
    if (sc.voiceId) studio.set("voiceId", sc.voiceId);
    setSelectedScriptId(sc.id);
    toast(`Script "${sc.name}" loaded`, "success");
  }

  function saveScript() {
    if (!scriptName.trim()) {
      toast("Name your script first", "error");
      return;
    }
    if (!text.trim()) {
      toast("Add some text before saving a script", "error");
      return;
    }
    scripts.saveScript.mutate(
      { name: scriptName.trim(), text, voiceId: studio.voiceId || null },
      {
        onSuccess: (sc) => {
          setScriptName("");
          setSelectedScriptId(sc.id);
          toast(`Script "${sc.name}" saved`, "success");
        },
        onError: (e) => toast(e instanceof Error ? e.message : "Failed to save script", "error"),
      }
    );
  }

  function handleDeleteScript(id: string, name: string) {
    if (confirm(`Delete script "${name}"?`)) {
      scripts.deleteScript.mutate(id, {
        onSuccess: () => {
          toast(`Script "${name}" deleted`, "success");
          setSelectedScriptId((cur) => (cur === id ? "" : cur));
        },
        onError: () => toast("Could not delete script", "error"),
      });
    }
  }

  const canGenerate =
    text.trim().length > 0 && Boolean(studio.voiceId) && studio.status !== "generating";

  const generating = studio.status === "generating" || merging;

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      {/* ---------- Header ---------- */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-2xl font-bold sm:text-3xl">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground">
              <SlidersHorizontal className="h-5 w-5 text-background" />
            </span>
            Generation Studio
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Fine-tune prosody, inject emotion tags, generate 2 variants, and pick your favorite.
            Runs on the free model.
          </p>
        </div>
        {selectedVoice && (
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm">
            <Mic className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">{selectedVoice.title}</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
              {studio.model.includes("free") ? "Free" : "Pro"}
            </span>
          </div>
        )}
      </div>

      {!studio.voiceId && sortedVoices.length === 0 && !voicesLoading && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-600/30 bg-amber-500/10 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p className="text-sm text-amber-700">
            You don&apos;t have any cloned voices yet.{" "}
            <a href="/clone" className="font-medium text-amber-800 underline">
              Clone your first voice
            </a>{" "}
            before using the studio.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* ---------- LEFT: Voice & Controls ---------- */}
        <aside className="min-w-0 space-y-4">
          <Section
            icon={Radio}
            step="1"
            title="Voice & Model"
            hint={selectedVoice ? selectedVoice.title : voicesLoading ? "Loading…" : "Pick a voice"}
          >
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="model">Model</Label>
                <Select
                  id="model"
                  value={studio.model}
                  onChange={(e) =>
                    studio.set("model", e.target.value as "s2.1-pro" | "s2.1-pro-free")
                  }
                >
                  <option value="s2.1-pro-free">s2.1-pro-free (free)</option>
                  <option value="s2.1-pro">s2.1-pro (paid)</option>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Free model by default — emotions are slightly subtler. Switch to paid or raise
                  Expressiveness below for stronger delivery.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="voice">Voice</Label>
                <Select
                  id="voice"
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
                  <p className="break-all text-xs text-muted-foreground">
                    reference_id:{" "}
                    <span className="font-mono">{selectedVoice.fishModelId}</span>
                  </p>
                )}
              </div>
            </div>
          </Section>

          <Section icon={SlidersHorizontal} step="2" title="Audio Controls" hint="Speed, volume, expressiveness">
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

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="expressiveness">Expressiveness</Label>
                  <span className="text-xs font-medium text-muted-foreground">
                    {studio.expressiveness.toFixed(2)}
                  </span>
                </div>
                <Slider
                  id="expressiveness"
                  min={0.5}
                  max={1}
                  step={0.05}
                  value={studio.expressiveness}
                  onValueChange={(v) => studio.set("expressiveness", v)}
                />
                <p className="text-xs text-muted-foreground">
                  Higher = stronger emotional delivery (temperature).
                </p>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="strong-emotions">Strong emotions</Label>
                  <p className="text-xs text-muted-foreground">[happy] → [very happy, cheerful]</p>
                </div>
                <Switch
                  id="strong-emotions"
                  checked={studio.strongEmotions}
                  onCheckedChange={(c) => studio.set("strongEmotions", c)}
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
          </Section>

          <EmotionTagChips
            tagMode={studio.tagMode}
            strongEmotions={studio.strongEmotions}
            onTagModeChange={handleTagModeChange}
            onInsert={insertEmotion}
          />
        </aside>

        {/* ---------- RIGHT: Canvas / History ---------- */}
        <div className="min-w-0 space-y-5">
          <div className="flex gap-1 rounded-xl border border-border bg-muted/60 p-1">
            <button
              onClick={() => setTab("canvas")}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-colors",
                tab === "canvas"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileText className="h-4 w-4" /> Text Canvas
            </button>
            <button
              onClick={() => setTab("history")}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-colors",
                tab === "history"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <History className="h-4 w-4" /> History
              {generations.data && generations.data.length > 0 && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px]",
                    tab === "history" ? "bg-background/20 text-background" : "bg-muted text-muted-foreground"
                  )}
                >
                  {generations.data.length}
                </span>
              )}
            </button>
          </div>

          {tab === "canvas" && (
            <>
              {/* Presets row */}
              <section className="glass-card rounded-2xl p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <Save className="h-4 w-4 text-muted-foreground" /> Presets
                  </h2>
                  <span className="text-xs text-muted-foreground">{presets.data?.length ?? 0}/20</span>
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <Select
                      value={selectedPresetId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setSelectedPresetId(id);
                        const p = presets.data?.find((x) => x.id === id);
                        if (p) applyPreset(p);
                      }}
                      disabled={presets.isLoading || presets.data?.length === 0}
                      className="flex-1"
                    >
                      <option value="">
                        {presets.isLoading
                          ? "Loading presets…"
                          : presets.data?.length === 0
                            ? "No presets yet — save one below"
                            : "Load a preset…"}
                      </option>
                      {presets.data?.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                    {selectedPresetId && (
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          const p = presets.data?.find((x) => x.id === selectedPresetId);
                          if (p) handleDeletePreset(p.id, p.name);
                        }}
                        loading={presets.deletePreset.isPending}
                        disabled={presets.deletePreset.isPending}
                        title="Delete the selected preset"
                        aria-label="Delete the selected preset"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      placeholder="Preset name…"
                      maxLength={60}
                      className="flex-1"
                    />
                    <Button
                      variant="outline"
                      onClick={savePreset}
                      loading={presets.savePreset.isPending}
                      disabled={presets.savePreset.isPending}
                    >
                      <Save className="h-4 w-4" /> Save
                    </Button>
                  </div>
                </div>
              </section>

              {/* Scripts */}
              <section className="glass-card rounded-2xl p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <FileText className="h-4 w-4 text-muted-foreground" /> Scripts
                  </h2>
                  <span className="text-xs text-muted-foreground">{scripts.data?.length ?? 0}/100</span>
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <Select
                      value={selectedScriptId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setSelectedScriptId(id);
                        const sc = scripts.data?.find((x) => x.id === id);
                        if (sc) applyScript(sc);
                      }}
                      disabled={scripts.isLoading || scripts.data?.length === 0}
                      className="flex-1"
                    >
                      <option value="">
                        {scripts.isLoading
                          ? "Loading scripts…"
                          : scripts.data?.length === 0
                            ? "No saved scripts yet"
                            : "Load a script…"}
                      </option>
                      {scripts.data?.map((sc) => (
                        <option key={sc.id} value={sc.id}>
                          {sc.name}
                        </option>
                      ))}
                    </Select>
                    {selectedScriptId && (
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          const sc = scripts.data?.find((x) => x.id === selectedScriptId);
                          if (sc) handleDeleteScript(sc.id, sc.name);
                        }}
                        loading={scripts.deleteScript.isPending}
                        disabled={scripts.deleteScript.isPending}
                        title="Delete the selected script"
                        aria-label="Delete the selected script"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={scriptName}
                      onChange={(e) => setScriptName(e.target.value)}
                      placeholder="Script name…"
                      maxLength={80}
                      className="flex-1"
                    />
                    <Button
                      variant="outline"
                      onClick={saveScript}
                      loading={scripts.saveScript.isPending}
                      disabled={scripts.saveScript.isPending}
                    >
                      <Save className="h-4 w-4" /> Save
                    </Button>
                  </div>
                </div>
              </section>

              {/* Text canvas */}
              <section className="glass-card rounded-2xl p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 font-semibold">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-foreground text-[11px] font-bold text-background">
                      3
                    </span>
                    Text Canvas
                  </h2>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                      Batch mode
                      <Switch checked={batchMode} onCheckedChange={setBatchMode} />
                    </label>
                    {batchMode && (
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                        Keep separate files
                        <Switch checked={keepSeparate} onCheckedChange={setKeepSeparate} />
                      </label>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {batchMode ? `${scriptLineCount} lines · ` : ""}
                      {text.length} chars
                    </span>
                  </div>
                </div>
                <Textarea
                  ref={textareaRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    batchMode
                      ? "One line = one audio file. Type each line on its own row…"
                      : "Type the text you want to speak… Use [whisper], [excited], [laugh], [long pause] for expression."
                  }
                  className="min-h-[220px] text-base leading-relaxed"
                  maxLength={5000}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                      e.preventDefault();
                      if (!generating) void generate();
                    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                      e.preventDefault();
                      saveScript();
                    }
                  }}
                />
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Shortcuts: <kbd className="rounded bg-muted px-1">Ctrl/⌘ + Enter</kbd> generate ·{" "}
                  <kbd className="rounded bg-muted px-1">Ctrl/⌘ + S</kbd> save script
                </p>
                {batchMode && (
                  <div className="mt-2 flex items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                    <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <p>
                      {keepSeparate ? (
                        <>
                          Each line becomes its own generation. Start a line with{" "}
                          <code className="rounded bg-muted px-1 py-0.5">[voice: Name]</code> to switch
                          voices in a script.
                        </>
                      ) : (
                        <>
                          Lines are combined into a single MP3. Start a line with{" "}
                          <code className="rounded bg-muted px-1 py-0.5">[voice: Name]</code> to switch
                          voices in a script.
                        </>
                      )}
                    </p>
                  </div>
                )}
                <div className="mt-4 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                  <Button
                    size="lg"
                    variant="brand"
                    className="w-full sm:flex-1"
                    onClick={generate}
                    disabled={!canGenerate || merging}
                    loading={generating}
                  >
                    {generating ? (
                      merging
                        ? "Merging audio…"
                        : batchMode && batchProgress
                          ? `Generating line ${batchProgress.done + 1} of ${batchProgress.total}…`
                          : "Generating 2 variants…"
                    ) : batchMode ? (
                      `Generate Batch (${scriptLineCount} lines${keepSeparate ? "" : " → 1 MP3"})`
                    ) : (
                      "Generate 2 Variants"
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={handleAutoTag}
                    disabled={!text.trim() || generating}
                    title="Scan the text and insert emotion + pause tags automatically"
                  >
                    <Wand2 className="h-4 w-4" /> Auto-Tag
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    disabled={merging}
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
                  <p className="mt-3 text-sm text-destructive">{studio.error}</p>
                )}
              </section>

              {/* Generation state */}
              {generating && (
                <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-muted/40 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  {batchMode && batchProgress && !merging && (
                    <div className="w-full max-w-xs">
                      <div className="h-1.5 overflow-hidden rounded-full bg-border">
                        <div
                          className="h-full rounded-full bg-foreground transition-all"
                          style={{ width: `${(batchProgress.done / batchProgress.total) * 100}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {batchProgress.done} of {batchProgress.total} done
                      </p>
                    </div>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {merging
                      ? "Combining segments into one audio…"
                      : batchMode && batchProgress
                        ? `Batch-generating line ${batchProgress.done + 1} of ${batchProgress.total}…`
                        : "Synthesizing 2 variants on the free model…"}
                  </p>
                </div>
              )}

              {/* Variants */}
              {studio.variants.length > 0 && (
                <div className="space-y-4">
                  {studio.variants.map((variant) => {
                    const isPicked = studio.selectedVariant === variant.index;
                    return (
                      <div key={variant.index}>
                        <WaveformPlayer
                          audioUrl={variant.url}
                          fileName={`klassiq-${selectedVoice?.title?.toLowerCase().replace(/\s+/g, "-") ?? "voice"}-variant-${variant.index + 1}.mp3`}
                        />
                        <div className="mt-2 flex items-center justify-center">
                          <Button
                            variant={isPicked ? "default" : "outline"}
                            size="sm"
                            onClick={() => pickVariant(variant.index)}
                            disabled={isPicked}
                          >
                            <Check className="h-4 w-4" />
                            {isPicked ? `Variant ${variant.index + 1} — your best` : `Pick variant ${variant.index + 1}`}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!studio.generatedUrl && !generating && (
                <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-center">
                  <FileText className="h-8 w-8 text-muted-foreground/40" />
                  <p className="text-sm text-muted-foreground">
                    Your 2 generated variants will appear here as waveforms.
                  </p>
                </div>
              )}
            </>
          )}

          {tab === "history" && (
            <section className="glass-card rounded-2xl p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-semibold">
                  <History className="h-4 w-4 text-muted-foreground" /> Generation History
                </h2>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={historyQuery}
                      onChange={(e) => setHistoryQuery(e.target.value)}
                      placeholder="Search text, voice…"
                      className="h-8 w-44 pl-8 text-xs"
                    />
                    {historyQuery && (
                      <button
                        onClick={() => setHistoryQuery("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label="Clear search"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  {generations.data && generations.data.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (
                          confirm(
                            "Delete ALL generations? This removes your entire history and its audio permanently."
                          )
                        ) {
                          generations.clearHistory.mutate(undefined, {
                            onSuccess: () => toast("Generation history cleared", "success"),
                          });
                        }
                      }}
                      disabled={generations.clearHistory.isPending}
                      className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      {generations.clearHistory.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      Delete all
                    </Button>
                  )}
                </div>
              </div>

              {generations.isLoading && (
                <div className="flex items-center justify-center py-16 text-muted-foreground">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading history…
                </div>
              )}
              {generations.isError && (
                <p className="py-16 text-center text-sm text-destructive">
                  Could not load your generation history.
                </p>
              )}
              {!generations.isLoading &&
                !generations.isError &&
                (generations.data?.length ?? 0) === 0 && (
                  <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                    <History className="h-10 w-10 text-muted-foreground/40" />
                    <p className="text-sm text-muted-foreground">
                      Nothing here yet — generate audio in the Text Canvas and it will be saved
                      here forever.
                    </p>
                  </div>
                )}
              {!generations.isLoading &&
                !generations.isError &&
                (generations.data?.length ?? 0) > 0 &&
                filteredHistory.length === 0 && (
                  <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                    <Search className="h-8 w-8 text-muted-foreground/40" />
                    <p className="text-sm text-muted-foreground">
                      No generations match “{historyQuery}”.
                    </p>
                  </div>
                )}

              {groupedHistory.map((group) => (
                <div key={group.label} className="mb-6 last:mb-0">
                  <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.label}
                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px]">
                      {group.items.length}
                    </span>
                  </h3>
                  <ul className="space-y-3">
                    {group.items.map((g) => (
                      <HistoryItem key={g.id} generation={g} />
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

function HistoryItem({ generation: g }: { generation: Generation }) {
  const generations = useGenerations();
  const [playingVariant, setPlayingVariant] = useState<number | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);

  function stopPlayback() {
    setPlayingVariant(null);
    if (audioEl) {
      audioEl.pause();
      setAudioEl(null);
    }
  }

  function togglePlay(index: number) {
    if (playingVariant === index) {
      stopPlayback();
      return;
    }
    stopPlayback();
    const audio = new Audio(`/api/generations/${g.id}/audio?variant=${index}`);
    setAudioEl(audio);
    audio.addEventListener("ended", () => setPlayingVariant(null));
    audio.addEventListener("play", () => setPlayingVariant(index));
    audio.addEventListener("error", () => {
      setPlayingVariant(null);
      toast("Could not play this generation", "error");
    });
    void audio.play();
  }

  const deleting = generations.deleteGeneration.isPending && generations.deleteGeneration.variables === g.id;
  const regenerating =
    generations.regenerateGeneration.isPending &&
    generations.regenerateGeneration.variables === g.id;
  const variantRows = Array.from({ length: g.variantCount }, (_, i) => i);

  return (
    <li className="rounded-xl border border-border bg-muted/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold">{g.voiceTitle}</p>
            <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] text-muted-foreground">
              {g.model}
            </span>
            {g.selectedVariant !== null && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                <Check className="h-3 w-3" /> Best: Variant {g.selectedVariant + 1}
              </span>
            )}
          </div>
          <p className="line-clamp-2 text-xs text-muted-foreground">{stripTags(g.text)}</p>
          <p className="mt-1 text-[10px] text-muted-foreground/70">
            {formatDateTime(g.createdAt)} · {g.variantCount} variants
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            onClick={() =>
              generations.regenerateGeneration.mutate(g.id, {
                onSuccess: (data) =>
                  toast(`Regenerated — ${data.added} new ${data.added === 1 ? "variant" : "variants"} added`, "success"),
                onError: (e) =>
                  toast(e instanceof Error ? e.message : "Regeneration failed", "error"),
              })
            }
            disabled={regenerating}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/40 hover:bg-muted hover:text-foreground disabled:opacity-50"
            aria-label="Regenerate audio"
            title="Generate 2 new variants from the same text"
          >
            {regenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            onClick={async () => {
              try {
                const daysRaw = window.prompt("Link expires in how many days? (leave blank to never expire)", "7");
                if (daysRaw === null) return;
                const days = daysRaw.trim() === "" ? null : Number(daysRaw);
                const res = await fetch(`/api/generations/${g.id}/share`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ expiresInDays: days }),
                });
                const json = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(json.error ?? "Could not create share link");
                const link = `${window.location.origin}${json.url}`;
                await navigator.clipboard.writeText(link);
                toast(
                  json.expiresAt
                    ? `Share link copied — expires ${formatDateTime(json.expiresAt)}`
                    : "Share link copied to clipboard",
                  "success"
                );
              } catch {
                toast("Could not create share link", "error");
              }
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/40 hover:bg-muted hover:text-foreground"
            aria-label="Share generation"
            title="Copy share link"
          >
            <Link2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => {
              if (confirm("Delete this generation? The audio will be removed permanently.")) {
                generations.deleteGeneration.mutate(g.id);
              }
            }}
            disabled={deleting}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
            aria-label="Delete generation"
          >
            {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {variantRows.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {variantRows.map((i) => {
            const isBest = g.selectedVariant === i;
            const playing = playingVariant === i;
            const selecting =
              generations.selectVariant.isPending &&
              generations.selectVariant.variables?.id === g.id &&
              generations.selectVariant.variables?.variant === i;
            return (
              <div
                key={i}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2 py-1",
                  isBest ? "border-emerald-600/40 bg-emerald-500/10" : "border-border bg-card"
                )}
              >
                <button
                  onClick={() => togglePlay(i)}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label={playing ? `Pause variant ${i + 1}` : `Play variant ${i + 1}`}
                >
                  {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                </button>
                <span className="text-xs font-medium">Variant {i + 1}</span>
                <a
                  href={`/api/generations/${g.id}/audio?variant=${i}&download=1`}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label={`Download variant ${i + 1}`}
                  title={`Download variant ${i + 1}`}
                >
                  <Download className="h-3 w-3" />
                </a>
                <button
                  onClick={() => generations.selectVariant.mutate({ id: g.id, variant: i })}
                  disabled={isBest || selecting}
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed",
                    isBest
                      ? "text-emerald-600"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                  aria-label={`Set variant ${i + 1} as best`}
                  title={isBest ? "Your best variant" : "Set as best"}
                >
                  {selecting ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Check className={cn("h-3 w-3", isBest && "font-bold")} />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </li>
  );
}
