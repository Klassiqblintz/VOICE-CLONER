"use client";

import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Upload,
  Play,
  Pause,
  Loader2,
  BarChart3,
  Waves,
  Sun,
  ArrowDownUp,
  Circle,
  Video,
  FileAudio,
  History,
  Music2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Select } from "@/components/ui/select";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import { stripTags } from "@/lib/tags";
import { useGenerations, type Generation } from "@/hooks/use-generations";
import {
  STYLE_OPTIONS,
  COLOR_PRESETS,
  BG_OPTIONS,
  computePeaks,
  synthFromPeaks,
  drawVisualizer,
  pickVideoMime,
  type VisualizerSettings,
  type VisualizerStyle,
  type BgChoice,
} from "@/lib/visualizer-engine";
import { decodeAudioBuffer, sniffAudioFormat } from "@/lib/audio";

const STYLE_ICONS: Record<VisualizerStyle, typeof BarChart3> = {
  bar: BarChart3,
  wave: Waves,
  radial: Sun,
  mirror: ArrowDownUp,
  blob: Circle,
};

const FFT_OPTIONS = [128, 256, 512, 1024, 2048];

function format(sec: number) {
  if (!Number.isFinite(sec)) return "0:00";
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function VisualizerPage() {
  const generations = useGenerations();

  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const bufferRef = useRef<AudioBuffer | null>(null);
  const startTimeRef = useRef(0);
  const offsetRef = useRef(0);
  const playingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [fileName, setFileName] = useState("");
  const [decoding, setDecoding] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [peaks, setPeaks] = useState<number[] | null>(null);

  const [settings, setSettings] = useState<VisualizerSettings>({
    style: "bar",
    color: "#8b5cf6",
    bg: "#0a0a0a",
    barWidth: 4,
    barGap: 3,
    sensitivity: 1,
    smoothing: 0.65,
    fftSize: 1024,
    radialLength: 1,
  });
  const [bgChoice, setBgChoice] = useState<BgChoice>("dark");
  const [customBg, setCustomBg] = useState("#0a0a0a");

  const [resolution, setResolution] = useState<"720" | "1080">("720");
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  const settingsRef = useRef(settings);
  const peaksRef = useRef(peaks);

  useEffect(() => {
    settingsRef.current = settings;
    peaksRef.current = peaks;
    playingRef.current = playing;
  });

  function ensureCtx(): AudioContext {
    if (!ctxRef.current) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new Ctor();
      const analyser = ctxRef.current.createAnalyser();
      analyser.connect(ctxRef.current.destination);
      analyserRef.current = analyser;
    }
    return ctxRef.current;
  }

  function stopSource() {
    const src = sourceRef.current;
    if (src) {
      src.onended = null;
      try {
        src.stop();
      } catch {
        // already stopped
      }
      src.disconnect();
      sourceRef.current = null;
    }
    setPlaying(false);
  }

  async function playFrom(offset: number) {
    const ctx = ensureCtx();
    if (!bufferRef.current) return;
    await ctx.resume();
    stopSource();
    const src = ctx.createBufferSource();
    src.buffer = bufferRef.current;
    src.connect(analyserRef.current!);
    src.onended = () => {
      if (sourceRef.current === src) {
        sourceRef.current = null;
        setPlaying(false);
        setCurrentTime(0);
        offsetRef.current = 0;
      }
    };
    sourceRef.current = src;
    src.start(0, offset);
    startTimeRef.current = ctx.currentTime - offset;
    setPlaying(true);
  }

  function togglePlay() {
    if (!bufferRef.current) return;
    if (playingRef.current) {
      const ctx = ensureCtx();
      offsetRef.current = Math.min(Math.max(0, ctx.currentTime - startTimeRef.current), duration);
      stopSource();
    } else {
      void playFrom(offsetRef.current);
    }
  }

  function seekTo(t: number) {
    if (!bufferRef.current) return;
    offsetRef.current = t;
    setCurrentTime(t);
    if (playingRef.current) void playFrom(t);
  }

  async function decodeAudio(arrayBuffer: ArrayBuffer, name: string, mime: string) {
    if (exporting) return;
    setDecoding(true);
    try {
      const decoded = await decodeAudioBuffer(arrayBuffer, mime);
      stopSource();
      bufferRef.current = decoded;
      setBuffer(decoded);
      setFileName(name);
      setDuration(decoded.duration);
      setCurrentTime(0);
      offsetRef.current = 0;
      setPeaks(computePeaks(decoded, 96));
    } catch {
      toast(
        `Could not decode that audio — it looks like ${sniffAudioFormat(
          arrayBuffer
        )} (${(arrayBuffer.byteLength / 1048576).toFixed(1)} MB). Try MP3 or WAV.`,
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
    if (exporting) return;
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

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const freq = new Uint8Array(settingsRef.current.fftSize / 2);
    const time = new Uint8Array(settingsRef.current.fftSize);
    let raf = 0;
    let lastUi = 0;

    const loop = (now: number) => {
      const s = settingsRef.current;
      const a = analyserRef.current;
      const b = bufferRef.current;

      if (a && b && playingRef.current) {
        if (a.fftSize !== s.fftSize) a.fftSize = s.fftSize;
        a.smoothingTimeConstant = s.smoothing;
        a.getByteFrequencyData(freq);
        a.getByteTimeDomainData(time);
        drawVisualizer(g, canvas.width, canvas.height, freq, time, s);
        if (now - lastUi > 200) {
          setCurrentTime(Math.min(b.duration, Math.max(0, a.context.currentTime - startTimeRef.current)));
          lastUi = now;
        }
      } else if (b && peaksRef.current) {
        const synth = synthFromPeaks(peaksRef.current, freq);
        time.fill(128);
        drawVisualizer(g, canvas.width, canvas.height, synth, time, s);
      } else {
        g.clearRect(0, 0, canvas.width, canvas.height);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  function resolveBg(): string | null {
    if (bgChoice === "transparent") return null;
    if (bgChoice === "dark") return "#0a0a0a";
    if (bgChoice === "light") return "#fafafa";
    return customBg;
  }

  const activeFormat = pickVideoMime(bgChoice === "transparent");

  async function handleExport() {
    if (!buffer || exporting) return;
    if (typeof HTMLCanvasElement.prototype.captureStream !== "function") {
      toast("Your browser can't record canvas video — try Chrome or Edge", "error");
      return;
    }
    const transparent = bgChoice === "transparent";
    const mime = pickVideoMime(transparent);
    if (!mime) {
      toast("Your browser can't record video — try Chrome or Edge", "error");
      return;
    }

    const w = resolution === "720" ? 1280 : 1920;
    const h = resolution === "720" ? 720 : 1080;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const g = off.getContext("2d");
    if (!g) return;
    const videoStream = off.captureStream(30);
    const videoTracks = videoStream.getVideoTracks();

    const wasPlaying = playingRef.current;
    if (wasPlaying) togglePlay();

    const ctx = ensureCtx();
    await ctx.resume();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const a = ctx.createAnalyser();
    a.fftSize = settings.fftSize;
    a.smoothingTimeConstant = settings.smoothing;
    const audioDest = ctx.createMediaStreamDestination();
    src.connect(a);
    a.connect(audioDest);
    const stream = new MediaStream([
      ...videoTracks,
      ...audioDest.stream.getAudioTracks(),
    ]);
    const rec = new MediaRecorder(stream, {
      mimeType: mime.mime,
      videoBitsPerSecond: mime.ext === "mp4" ? 10_000_000 : 8_000_000,
    });
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const bg = transparent && mime.ext === "webm" ? null : transparent ? "#000000" : resolveBg();
    const opts: VisualizerSettings = { ...settings, bg };
    const freq = new Uint8Array(a.frequencyBinCount);
    const time = new Uint8Array(a.fftSize);

    setExporting(true);
    setExportProgress(0);

    let finished = false;
    let blobResolve!: (b: Blob) => void;
    let blobReject!: (e: Error) => void;
    const blobPromise = new Promise<Blob>((resolve, reject) => {
      blobResolve = resolve;
      blobReject = reject;
    });
    rec.onstop = () => blobResolve(new Blob(chunks, { type: mime.mime }));
    rec.onerror = () => blobReject(new Error("recording failed"));

    let renderId = 0;
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;

    const cleanup = () => {
      if (endTimer) clearTimeout(endTimer);
      if (watchdog) clearTimeout(watchdog);
      window.clearInterval(renderId);
      try {
        src.disconnect();
      } catch {
        // already disconnected
      }
      try {
        a.disconnect();
      } catch {
        // already disconnected
      }
      try {
        audioDest.disconnect();
      } catch {
        // already disconnected
      }
      for (const t of videoTracks) t.stop();
      for (const t of audioDest.stream.getAudioTracks()) t.stop();
      setExporting(false);
      setExportProgress(0);
      if (wasPlaying) void playFrom(offsetRef.current);
    };

    const stopRecording = () => {
      if (finished) return;
      finished = true;
      try {
        if (rec.state === "recording") {
          rec.stop();
        } else {
          blobResolve(new Blob(chunks, { type: mime.mime }));
        }
      } catch {
        blobReject(new Error("recording failed"));
      }
    };

    src.onended = stopRecording;

    try {
      const startCtx = ctx.currentTime;
      src.start(0, 0);
      rec.start();
      endTimer = setTimeout(stopRecording, buffer.duration * 1000 + 2000);
      watchdog = setTimeout(stopRecording, buffer.duration * 1000 + 10_000);

      const render = () => {
        a.getByteFrequencyData(freq);
        a.getByteTimeDomainData(time);
        drawVisualizer(g, w, h, freq, time, opts);
        const t = ctx.currentTime - startCtx;
        setExportProgress(Math.min(1, Math.max(0, t / buffer.duration)));
      };
      renderId = window.setInterval(render, 33);

      const blob = await blobPromise;
      const url = URL.createObjectURL(blob);
      const aEl = document.createElement("a");
      aEl.href = url;
      aEl.download = `klassiq-visualizer-${new Date().toISOString().slice(0, 10)}.${mime.ext}`;
      aEl.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      toast(`Exported ${mime.ext.toUpperCase()} video — ${(blob.size / 1024 / 1024).toFixed(1)} MB`, "success");
    } catch {
      toast("Export failed — try again", "error");
    } finally {
      cleanup();
    }
  }

  function set<K extends keyof VisualizerSettings>(key: K, value: VisualizerSettings[K]) {
    setSettings((s) => ({ ...s, [key]: value }));
  }

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      {/* ==== Section 1: Introduction ==== */}
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground">
            <AudioLines className="h-5 w-5 text-background" />
          </span>{" "}
          Audio Visualizer
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Turn any voice clip into an animated visualizer video — right in your browser. Nothing
          is uploaded or processed on a server.
        </p>
      </div>

      {/* ==== Sections 2-5: Main grid ==== */}
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">

        {/* Left column: Audio Source ==== */}
        <aside className="min-w-0 space-y-5">
          {/* Section 2: Audio Source */}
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
              disabled={decoding || exporting}
            >
              {decoding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Upload audio file
            </Button>

            {generations.data && generations.data.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <History className="h-3.5 w-3.5" /> From your generations
                </p>
                <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {generations.data.map((g) => (
                    <GenerationCard key={g.id} g={g} onLoad={loadGeneration} disabled={exporting} />
                  ))}
                </ul>
              </div>
            )}

            {buffer && (
              <p className="mt-3 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                <Music2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{fileName}</span>
              </p>
            )}
          </section>
        </aside>

        {/* Right column ==== */}
        <div className="min-w-0 space-y-5">

          {/* Section 3: Visualization Workspace ==== */}
          <section className="glass-card rounded-2xl p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-semibold">
                <AudioLines className="h-4 w-4 text-muted-foreground" /> Preview
              </h2>
              {buffer && (
                <span className="text-xs text-muted-foreground">
                  {format(currentTime)} / {format(duration)}
                </span>
              )}
            </div>

            <div
              className="aspect-video w-full overflow-hidden rounded-2xl border border-border bg-[repeating-conic-gradient(#e4e4e7_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px]"
              style={bgChoice === "dark" ? { backgroundColor: "#0a0a0a" } : undefined}
            >
              <canvas ref={previewRef} className="h-full w-full" />
              {!buffer && !decoding && (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center">
                  <AudioLines className="h-8 w-8 text-muted-foreground/40" />
                  <p className="px-6 text-sm text-muted-foreground">
                    Upload audio or load one of your generations to see the visualizer.
                  </p>
                </div>
              )}
              {decoding && (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Decoding audio…</p>
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center gap-3">
              <button
                onClick={togglePlay}
                disabled={!buffer || exporting}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-all hover:opacity-90 disabled:opacity-50"
                aria-label={playing ? "Pause" : "Play"}
              >
                {playing ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
              </button>
              <span className="w-12 shrink-0 text-xs tabular-nums text-muted-foreground">
                {format(currentTime)}
              </span>
              <Slider
                min={0}
                max={duration || 1}
                step={0.05}
                value={Math.min(currentTime, duration || 1)}
                onValueChange={seekTo}
                disabled={!buffer}
                className="min-w-0 flex-1"
              />
              <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                {format(duration)}
              </span>
            </div>
          </section>

          {/* Section 4: Customization Controls ==== */}
          <section className="glass-card rounded-2xl p-5 space-y-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <FileAudio className="h-4 w-4 text-muted-foreground" /> Style
            </h2>

            <div className="space-y-2">
              {STYLE_OPTIONS.map((s) => {
                const Icon = STYLE_ICONS[s.id];
                const active = settings.style === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => set("style", s.id)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl border py-2.5 text-[10px] font-medium transition-colors",
                      active
                        ? "border-transparent bg-foreground text-background"
                        : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {s.label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Color</p>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  Custom
                  <input
                    type="color"
                    value={settings.color}
                    onChange={(e) => set("color", e.target.value)}
                    className="h-7 w-9 cursor-pointer rounded-md border border-border bg-card"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => set("color", c.value)}
                    title={c.name}
                    className={cn(
                      "h-7 w-7 rounded-full transition-transform hover:scale-110",
                      settings.color.toLowerCase() === c.value
                        ? "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                        : ""
                    )}
                    style={{ backgroundColor: c.value }}
                    aria-label={`Color ${c.name}`}
                  >
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <p className="text-sm font-medium">Background</p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <label>
                  <input
                    type="radio"
                    value="transparent"
                    checked={bgChoice === "transparent"}
                    onChange={() => setBgChoice("transparent")}
                    className="w-4 h-4 rounded border border-border bg-card cursor-pointer"
                  />
                  Transparent
                </label>
                <label>
                  <input
                    type="radio"
                    value="dark"
                    checked={bgChoice === "dark"}
                    onChange={() => setBgChoice("dark")}
                    className="w-4 h-4 rounded border border-border bg-card cursor-pointer"
                  />
                  Dark
                </label>
                <label>
                  <input
                    type="radio"
                    value="light"
                    checked={bgChoice === "light"}
                    onChange={() => setBgChoice("light")}
                    className="w-4 h-4 rounded border border-border bg-card cursor-pointer"
                  />
                  Light
                </label>
              </div>
              {bgChoice === "custom" && (
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  Custom
                  <input
                    type="color"
                    value={customBg}
                    onChange={(e) => setCustomBg(e.target.value)}
                    className="h-7 w-9 cursor-pointer rounded-md border border-bg bg-card"
                  />
                </label>
              )}
            </div>

            <div className="mt-5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Bar width</p>
                <span className="text-xs text-muted-foreground">{settings.barWidth}px</span>
              </div>
              <Slider
                min={1}
                max={16}
                step={1}
                value={settings.barWidth}
                onValueChange={(v) => set("barWidth", v)}
              />
              <div className="flex items-center justify-between mt-2">
                <p className="text-sm font-medium">Bar gap</p>
                <span className="text-xs text-muted-foreground">{settings.barGap}px</span>
              </div>
              <Slider
                min={0}
                max={12}
                step={1}
                value={settings.barGap}
                onValueChange={(v) => set("barGap", v)}
              />
              <div className="flex items-center justify-between mt-2">
                <p className="text-sm font-medium">Sensitivity</p>
                <span className="text-xs text-muted-foreground">{settings.sensitivity.toFixed(2)}x</span>
              </div>
              <Slider
                min={0.5}
                max={3}
                step={0.05}
                value={settings.sensitivity}
                onValueChange={(v) => set("sensitivity", v)}
              />
              <div className="flex items-center justify-between mt-2">
                <p className="text-sm font-medium">Smoothing</p>
                <span className="text-xs text-muted-foreground">{settings.smoothing.toFixed(2)}</span>
              </div>
              <Slider
                min={0}
                max={0.9}
                step={0.05}
                value={settings.smoothing}
                onValueChange={(v) => set("smoothing", v)}
              />
              {settings.style === "radial" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">Radial length</p>
                    <span className="text-xs text-muted-foreground">{settings.radialLength.toFixed(2)}x</span>
                  </div>
                  <Slider
                    min={0.5}
                    max={2}
                    step={0.05}
                    value={settings.radialLength}
                    onValueChange={(v) => set("radialLength", v)}
                  />
                </div>
              )}
              <div className="space-y-2">
                <p className="text-sm font-medium">FFT detail</p>
                <Select value={settings.fftSize} onChange={(e) => set("fftSize", Number(e.target.value))}>
                  {FFT_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f} bins
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </section>

          {/* Section 5: Export/Download ==== */}
          <section className="glass-card rounded-2xl p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <Video className="h-4 w-4 text-muted-foreground" /> Export Video
            </h2>

            <div className="mb-4 flex items-center gap-3">
              <p className="text-sm font-medium">Resolution</p>
              <div className="flex gap-1 rounded-xl border border-border bg-muted/60 p-1">
                {(["720", "1080"] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setResolution(r)}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                      resolution === r ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {r === "720" ? "720p" : "1080p"}
                  </button>
                ))}
              </div>
            </div>

            <Button
              size="lg"
              variant="brand"
              className="w-full"
              onClick={handleExport}
              disabled={!buffer}
              loading={exporting}
            >
              {exporting
                ? `Rendering ${resolution}p…`
                : `Export full track as ${activeFormat?.ext.toUpperCase() ?? "video"}`
              }
            </Button>

            {exporting && (
              <div className="mt-4 space-y-2">
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-foreground transition-[width] duration-150"
                    style={{ width: `${Math.round(exportProgress * 100)}%` }}
                  />
                </div>
                <p className="text-center text-xs text-muted-foreground">
                  {Math.round(exportProgress * 100)}% — keep this tab open</p>
              </div>
            )}

            <p className="mt-3 text-xs text-muted-foreground">
              The whole track is rendered in your browser — nothing is uploaded.{" "}
              {activeFormat?.ext === "mp4"
                ? "MP4 (H.264) plays on PC and mobile."
                : "Transparent background exports as WebM (VP9)."}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

function GenerationCard({
  g,
  onLoad,
  disabled,
}: {
  g: Generation;
  onLoad: (g: Generation, variant: number) => Promise<void>;
  disabled?: boolean;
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
        <span className="shrink-0 text-[10px] text-muted-foreground/70">{formatDateTimeShort(g.createdAt)}</span>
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
        <Button
          size="sm"
          variant="outline"
          onClick={load}
          loading={loading}
          disabled={disabled}
          className="shrink-0"
        >
          Load
        </Button>
      </div>
    </li>
  );
}

function formatDateTimeShort(date: string | Date) {
  return new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
