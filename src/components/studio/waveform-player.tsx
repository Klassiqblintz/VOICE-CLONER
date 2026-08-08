"use client";

import { useRef, useEffect, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Pause, Play, Download, Loader2 } from "lucide-react";

export function WaveformPlayer({ audioUrl, fileName }: { audioUrl: string; fileName: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    setError(false);
    setReady(false);

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: "rgba(139, 92, 246, 0.5)",
      progressColor: "rgb(139, 92, 246)",
      cursorColor: "rgba(16, 185, 129, 0.8)",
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
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={togglePlay}
            disabled={!ready || error}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white shadow-lg shadow-purple-950/40 transition-all hover:bg-primary-hover disabled:opacity-50"
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
          </button>
          <div className="text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">Generated audio</p>
            <p>
              {format(currentTime)} / {format(duration)}
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            const a = document.createElement("a");
            a.href = audioUrl;
            a.download = fileName;
            a.click();
          }}
          disabled={!ready}
          className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-sm font-medium text-emerald-400 transition-colors hover:bg-emerald-500/20 disabled:opacity-50"
        >
          <Download className="h-4 w-4" /> Download .mp3
        </button>
      </div>

      <div className="waveform-shell">
        {!ready && !error && (
          <div className="flex h-[88px] items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Decoding audio…
          </div>
        )}
        {error && (
          <div className="flex h-[88px] items-center justify-center text-sm text-red-400">
            Could not decode audio.
          </div>
        )}
        <div ref={containerRef} className={error ? "hidden" : ""} />
      </div>
    </div>
  );
}