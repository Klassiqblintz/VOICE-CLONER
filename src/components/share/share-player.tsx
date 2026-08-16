"use client";

import { useRef, useState } from "react";
import { Play, Pause, Download, Loader2 } from "lucide-react";

export function SharePlayer({
  audioUrl,
  downloadUrl,
  fileName,
}: {
  audioUrl: string;
  downloadUrl: string;
  fileName: string;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
    } else {
      void audio.play();
    }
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
        <button
          onClick={togglePlay}
          disabled={loading || error}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-foreground text-background transition-all hover:opacity-90 disabled:opacity-50"
          aria-label={playing ? "Pause" : "Play"}
        >
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : playing ? (
            <Pause className="h-5 w-5" />
          ) : (
            <Play className="ml-0.5 h-5 w-5" />
          )}
        </button>
        <div className="text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">{fileName}</p>
          <p>
            {format(currentTime)} / {format(duration)}
          </p>
        </div>
        <a
          href={downloadUrl}
          download={fileName}
          className="flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          <Download className="h-4 w-4" /> Download
        </a>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-foreground transition-[width] duration-200"
          style={{ width: duration > 0 ? `${(currentTime / duration) * 100}%` : "0%" }}
        />
      </div>

      {error && (
        <p className="mt-3 text-center text-sm text-destructive">Could not load this audio.</p>
      )}

      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onCanPlay={() => setLoading(false)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => {
          setLoading(false);
          setError(true);
        }}
      />
    </div>
  );
}