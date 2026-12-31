"use client";

import { useRef, useEffect, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Pause, Play, Download, Loader2 } from "lucide-react";
import { downloadAsWav } from "@/lib/wav-export";

export function WaveformPlayer({
  audioUrl,
  fileName,
  label = "Generated audio",
  downloadLabel = "Download .mp3",
}: {
  audioUrl: string;
  fileName: string;
  label?: string;
  downloadLabel?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);
  const [wavBusy, setWavBusy] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    setError(false);
    setReady(false);

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: "var(--wf-wave)",
      progressColor: "var(--wf-progress)",
      cursorColor: "var(--wf-cursor)",
      cursorWidth: 2,
      barWidth: 3,
      barGap: 2,
      barRadius: 3,
      height: 88,
      url: audioUrl,
    });

    wavesurferRef.current = ws;

    ws.on("ready", () => {
      setReady(true);
      setDuration(ws.getDuration());
    });
    ws.on("play", () => setPlaying(true));
    ws.on("pause", () => setPlaying(false));
    ws.on("finish", () => setPlaying(false));
    ws.on("audioprocess", () => setCurrentTime(ws.getCurrentTime()));
    ws.on("error", () => setError(true));
    ws.on("decode", () => setReady(true));
    ws.on("interaction", () => {});

    return () => {
      ws.destroy();
      wavesurferRef.current = null;
    };
  }, [audioUrl]);

  function togglePlay() {
    const ws = wavesurferRef.current;
    if (!ws) return;
    if (ws.isPlaying()) ws.pause();
    else void ws.play();
  }

  function format(sec: number) {
    if (!Number.isFinite(sec)) return "0:00";
    const s = Math.floor(sec % 60);
    const m = Math.floor(sec / 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={togglePlay}
            disabled={!ready || error}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-foreground text-background transition-all hover:opacity-90 disabled:opacity-50"
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
          </button>
          <div className="text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">{label}</p>
            <p>
              {format(currentTime)} / {format(duration)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={async () => {
              setWavBusy(true);
              try {
                await downloadAsWav(audioUrl, fileName);
              } catch {
                const a = document.createElement("a");
                a.href = audioUrl;
                a.download = fileName;
                a.click();
              } finally {
                setWavBusy(false);
              }
            }}
            disabled={!ready || wavBusy}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
            title="Download as WAV"
          >
            {wavBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} WAV
          </button>
          <button
            onClick={() => {
              const a = document.createElement("a");
              a.href = audioUrl;
              a.download = fileName;
              a.click();
            }}
            disabled={!ready}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> {downloadLabel}
          </button>
        </div>
      </div>

      <div className="waveform-shell">
        {!ready && !error && (
          <div className="flex h-[88px] items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Decoding audio…
          </div>
        )}
        {error && (
          <div className="flex h-[88px] items-center justify-center text-sm text-destructive">
            Could not decode audio.
          </div>
        )}
        <div ref={containerRef} className={error ? "hidden" : ""} />
      </div>
    </div>
  );
}