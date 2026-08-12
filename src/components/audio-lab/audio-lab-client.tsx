"use client";

import { useEffect, useRef, useState } from "react";
import {
  AudioWaveform,
  Upload,
  Loader2,
  History,
  FileAudio,
  Music2,
  Scissors,
  Sparkles,
  Mic,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { toast } from "@/store/toast";
import { stripTags } from "@/lib/tags";
import { useGenerations, type Generation } from "@/hooks/use-generations";
import { WaveformPlayer } from "@/components/studio/waveform-player";
import { audioBufferToWav, decodeAudioBuffer, sniffAudioFormat } from "@/lib/audio";
import {
  separateAudio,
  stemToAudioBuffer,
  mixStems,
  MODEL_MB,
} from "@/lib/demucs-engine";

type Phase = "idle" | "download" | "processing" | "done" | "error";

interface Source {
  name: string;
  url: string;
  buffer: AudioBuffer;
}

export function AudioLabClient() {
  const generations = useGenerations();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlsRef = useRef<string[]>([]);
  const [source, setSource] = useState<Source | null>(null);
  const [decoding, setDecoding] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [chunkInfo, setChunkInfo] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ vocals: string; instrumental: string } | null>(null);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  function rememberUrl(url: string) {
    urlsRef.current.push(url);
    return url;
  }

  function replaceSource(next: Source) {
    if (source) URL.revokeObjectURL(source.url);
    setResult((r) => {
      if (r) {
        URL.revokeObjectURL(r.vocals);
        URL.revokeObjectURL(r.instrumental);
      }
      return null;
    });
    setSource(next);
    setPhase("idle");
    setProgress(0);
    setChunkInfo(null);
    setError("");
  }

  async function decodeAudio(arrayBuffer: ArrayBuffer, name: string, mime: string) {
    setDecoding(true);
    try {
      const decoded = await decodeAudioBuffer(arrayBuffer, mime);
      const blob = new Blob([arrayBuffer], { type: mime || "audio/mpeg" });
      replaceSource({
        name,
        url: rememberUrl(URL.createObjectURL(blob)),
        buffer: decoded,
      });
      toast("Audio loaded", "success");
    } catch (err) {
      const detail =
        err instanceof Error && err.message.includes("Media element")
          ? " the file seems unplayable in this browser"
          : "";
      toast(
        `Could not decode that audio — it looks like ${sniffAudioFormat(
          arrayBuffer
        )} (${(arrayBuffer.byteLength / 1048576).toFixed(1)} MB)${detail}. Try MP3 or WAV.`,
        "error"
      );
    } finally {
      setDecoding(false);
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      await decodeAudio(await file.arrayBuffer(), file.name, file.type || "audio/mpeg");
    } catch {
      toast("Could not read that file", "error");
    }
  }

  async function loadGeneration(g: Generation, variant: number) {
    try {
      const res = await fetch(`/api/generations/${g.id}/audio?variant=${variant}`);
      if (!res.ok) throw new Error("fetch failed");
      const blob = await res.blob();
      await decodeAudio(
        await blob.arrayBuffer(),
        `${g.voiceTitle} — variant ${variant + 1}.mp3`,
        blob.type || "audio/mpeg"
      );
    } catch {
      toast("Could not load that generation", "error");
    }
  }

  async function runSeparation() {
    if (!source || (phase !== "idle" && phase !== "error")) return;
    setPhase("download");
    setProgress(0);
    setChunkInfo(null);
    setError("");
    try {
      const tracks = await separateAudio(source.buffer, (p, f) => {
        setPhase(p);
        setProgress(f);
        if (p === "processing") {
          const total = Math.ceil((source.buffer.duration / 7.8) / 0.75) + 1;
          setChunkInfo({ done: Math.round(f * total), total });
        }
      });
      const vocalsBuf = stemToAudioBuffer(tracks.vocals);
      const instBuf = stemToAudioBuffer(mixStems([tracks.drums, tracks.bass, tracks.other]));
      setResult({
        vocals: rememberUrl(URL.createObjectURL(new Blob([audioBufferToWav(vocalsBuf)], { type: "audio/wav" }))),
        instrumental: rememberUrl(
          URL.createObjectURL(new Blob([audioBufferToWav(instBuf)], { type: "audio/wav" }))
        ),
      });
      setPhase("done");
      toast("Vocals removed — stems ready to download", "success");
    } catch (err) {
      setPhase("error");
      setError(err instanceof Error ? err.message : "Separation failed");
      toast(error || "Separation failed", "error");
    }
  }

  const baseName = source
    ? source.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-") || "audio"
    : "audio";

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground">
            <AudioWaveform className="h-5 w-5 text-background" />
          </span>{" "}
          Audio Lab — Vocal Remover
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Isolate the voice or strip it out of any track to make a karaoke version. The AI runs
          entirely in your browser — nothing is uploaded.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <aside className="min-w-0 space-y-5">
          <section className="glass-card rounded-2xl p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <FileAudio className="h-4 w-4 text-muted-foreground" /> Audio Source
            </h2>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
              className="hidden"
              onChange={onFile}
            />
            <Button
              variant="outline"
              className="w-full"
              onClick={() => fileInputRef.current?.click()}
              disabled={decoding}
            >
              {decoding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Upload audio file
            </Button>

            {generations.data && generations.data.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <History className="h-3.5 w-3.5" /> From your generations
                </p>
                <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {generations.data.map((g) => (
                    <GenerationCard key={g.id} g={g} onLoad={loadGeneration} />
                  ))}
                </ul>
              </div>
            )}

            {source && (
              <p className="mt-3 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                <Music2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{source.name}</span>
              </p>
            )}
          </section>

          <section className="glass-card rounded-2xl p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold">
              <Sparkles className="h-4 w-4 text-muted-foreground" /> How it works
            </h2>
            <ol className="list-decimal space-y-1.5 pl-5 text-xs text-muted-foreground">
              <li>Load any song with a voice in it.</li>
              <li>Press Remove Vocals — the AI separates the audio in your browser.</li>
              <li>Download the vocals (acapella) or the instrumental (karaoke).</li>
            </ol>
            <p className="mt-3 rounded-xl border border-border bg-muted/40 p-3 text-[11px] text-muted-foreground">
              First run downloads the AI model (~{MODEL_MB} MB, cached afterwards). Browsers with
              WebGPU are much faster; others fall back to a slower engine. Songs longer than a few
              minutes take a while — keep the tab open.
            </p>
          </section>
        </aside>

        <div className="min-w-0 space-y-5">
          <section className="glass-card rounded-2xl p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <Scissors className="h-4 w-4 text-muted-foreground" /> Vocal Remover
            </h2>

            {!source && !decoding && (
              <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-center">
                <Mic className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  Upload a track or pick one of your generations to separate vocals from it.
                </p>
              </div>
            )}
            {decoding && (
              <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Decoding audio…</p>
              </div>
            )}

            {source && (
              <>
                <WaveformPlayer audioUrl={source.url} fileName={`${baseName}.mp3`} label="Source audio" />

                <div className="mt-5">
                  {(phase === "idle" || phase === "error") && (
                    <Button
                      size="lg"
                      variant="brand"
                      className="w-full"
                      onClick={runSeparation}
                    >
                      {phase === "error" ? "Try Again" : "Remove Vocals"}
                    </Button>
                  )}
                  {phase === "error" && (
                    <p className="mt-2 text-center text-sm text-destructive">{error}</p>
                  )}

                  {(phase === "download" || phase === "processing") && (
                    <div className="space-y-2">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-foreground transition-[width] duration-200"
                          style={{ width: `${Math.round(progress * 100)}%` }}
                        />
                      </div>
                      <p className="text-center text-xs text-muted-foreground">
                        {phase === "download"
                          ? `Downloading AI model… ${Math.round(progress * MODEL_MB)} MB of ${MODEL_MB} MB (first run only)`
                          : chunkInfo
                            ? `Separating audio… chunk ${chunkInfo.done} of ${chunkInfo.total}`
                            : "Separating audio…"}
                      </p>
                      <p className="text-center text-[11px] text-muted-foreground/70">
                        Keep this tab open — this runs on your device.
                      </p>
                    </div>
                  )}

                  {phase === "done" && result && (
                    <div className="space-y-4">
                      <WaveformPlayer
                        audioUrl={result.vocals}
                        fileName={`${baseName}-vocals.wav`}
                        label="Vocals (acapella)"
                        downloadLabel="Download .wav"
                      />
                      <WaveformPlayer
                        audioUrl={result.instrumental}
                        fileName={`${baseName}-instrumental.wav`}
                        label="Instrumental (karaoke)"
                        downloadLabel="Download .wav"
                      />
                      <div className="flex items-start gap-2 rounded-xl border border-emerald-600/30 bg-emerald-500/10 p-3 text-xs text-emerald-700">
                        <Mic className="mt-0.5 h-4 w-4 shrink-0" />
                        <p>
                          Want to clone that singer? Download the vocals, then head to{" "}
                          <a href="/clone" className="font-medium underline">
                            Clone Voice
                          </a>{" "}
                          and upload it as your sample.
                        </p>
                      </div>
                      <Button variant="outline" className="w-full" onClick={runSeparation}>
                        <Scissors className="h-4 w-4" /> Re-run on the same track
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function GenerationCard({
  g,
  onLoad,
}: {
  g: Generation;
  onLoad: (g: Generation, variant: number) => Promise<void>;
}) {
  const [variant, setVariant] = useState(g.selectedVariant ?? 0);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      await onLoad(g, variant);
    } finally {
      setLoading(false);
    }
  }

  return (
    <li className="rounded-xl border border-border bg-muted/40 p-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="truncate text-xs font-semibold">{g.voiceTitle}</p>
        <span className="shrink-0 text-[10px] text-muted-foreground/70">
          {new Date(g.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
        </span>
      </div>
      <p className="mb-2 line-clamp-1 text-[11px] text-muted-foreground">{stripTags(g.text)}</p>
      <div className="flex items-center gap-2">
        <Select value={variant} onChange={(e) => setVariant(Number(e.target.value))}>
          {Array.from({ length: g.variantCount }, (_, i) => (
            <option key={i} value={i}>
              Variant {i + 1}
            </option>
          ))}
        </Select>
        <Button size="sm" variant="outline" onClick={load} loading={loading} className="shrink-0">
          Load
        </Button>
      </div>
    </li>
  );
}
