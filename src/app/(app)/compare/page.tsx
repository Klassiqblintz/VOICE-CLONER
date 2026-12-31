"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowLeftRight, Loader2 } from "lucide-react";
import { useVoices } from "@/hooks/use-voices";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { WaveformPlayer } from "@/components/studio/waveform-player";
import { toast } from "@/store/toast";

interface CompareResult {
  voiceId: string;
  url: string;
  name: string;
}

async function generateFor(voiceId: string, name: string, text: string): Promise<CompareResult> {
  const res = await fetch("/api/tts/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      reference_id: voiceId,
      model: "s2.1-pro-free",
      variants: 1,
      speed: 1,
      volume: 0,
    }),
    signal: AbortSignal.timeout(300_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Generation failed");
  const variant = json.variants?.[0];
  if (!variant?.audioUrl) throw new Error("No audio returned");
  return { voiceId, name, url: variant.audioUrl as string };
}

export default function ComparePage() {
  const { data: voices = [], isLoading } = useVoices();
  const [voiceA, setVoiceA] = useState("");
  const [voiceB, setVoiceB] = useState("");
  const [text, setText] = useState("Hello! [excited] This is an A/B comparison of my cloned voices.");
  const [resultA, setResultA] = useState<CompareResult | null>(null);
  const [resultB, setResultB] = useState<CompareResult | null>(null);
  const [generating, setGenerating] = useState(false);

  const voiceAObj = voices.find((v) => v.id === voiceA);
  const voiceBObj = voices.find((v) => v.id === voiceB);

  async function compare() {
    if (!text.trim()) {
      toast("Type something to compare first", "error");
      return;
    }
    if (!voiceA || !voiceB) {
      toast("Pick two voices to compare", "error");
      return;
    }
    if (voiceA === voiceB) {
      toast("Pick two different voices", "error");
      return;
    }
    setGenerating(true);
    setResultA(null);
    setResultB(null);
    try {
      const [a, b] = await Promise.all([
        generateFor(voiceA, voiceAObj?.title ?? "Voice A", text),
        generateFor(voiceB, voiceBObj?.title ?? "Voice B", text),
      ]);
      setResultA(a);
      setResultB(b);
      toast("Both takes generated — compare them", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Comparison failed", "error");
    } finally {
      setGenerating(false);
    }
  }

  const voiceOptions = (value: string, onChange: (v: string) => void) => (
    <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Choose a voice">
      <option value="">{isLoading ? "Loading voices…" : "Select a voice"}</option>
      {voices.map((v) => (
        <option key={v.id} value={v.id}>
          {v.title} ({v.state})
        </option>
      ))}
    </Select>
  );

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
            <ArrowLeftRight className="h-5 w-5 text-background" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">A/B Voice Comparison</h1>
            <p className="text-sm text-muted-foreground">
              Generate the same line with two voices and compare them side by side.
            </p>
          </div>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-5">
        <label htmlFor="compare-text" className="text-sm font-medium">
          Text to compare
        </label>
        <Textarea
          id="compare-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          className="mt-2"
          placeholder="Type a line to speak with both voices…"
        />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="voice-a" className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Voice A
            </label>
            {voiceOptions(voiceA, setVoiceA)}
          </div>
          <div>
            <label htmlFor="voice-b" className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Voice B
            </label>
            {voiceOptions(voiceB, setVoiceB)}
          </div>
        </div>
        <div className="mt-4 flex items-center justify-end">
          <Button onClick={compare} disabled={generating || voices.length < 2}>
            {generating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating both…
              </>
            ) : (
              "Generate & compare"
            )}
          </Button>
        </div>
        {voices.length < 2 && !isLoading && (
          <p className="mt-2 text-xs text-muted-foreground">
            You need at least two cloned voices to compare. <Link href="/clone" className="text-primary underline">Clone a voice</Link>
          </p>
        )}
      </div>

      {(resultA || resultB) && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {[resultA, resultB].map((result, i) =>
            result ? (
              <div key={i} className="glass-card rounded-2xl p-4">
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {i === 0 ? "A" : "B"}
                  </span>
                  {result.name}
                </p>
                <WaveformPlayer
                  audioUrl={result.url}
                  fileName={`compare-${i === 0 ? "a" : "b"}-${result.name}.mp3`}
                  label={`${i === 0 ? "Voice A" : "Voice B"} waveform`}
                />
              </div>
            ) : null
          )}
        </div>
      )}
    </main>
  );
}
