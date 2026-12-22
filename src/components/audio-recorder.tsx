"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { Mic, Square, Timer, Trash2, AudioLines, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/store/toast";
import { convertToWavFile, formatDuration } from "@/lib/audio";
import { uploadSampleDirect, type UploadedSample } from "@/lib/client-storage";

const MAX_SECONDS = 120;
const MIN_SECONDS = 10;

export function AudioRecorder({ onAudioReady }: { onAudioReady: (upload: UploadedSample | null) => void }) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [hasRecording, setHasRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => () => cleanup(), [cleanup]);

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferred = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", ""];
      const mimeType = preferred.find((m) => !m || MediaRecorder.isTypeSupported(m)) ?? "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        cleanup();
        try {
          const wav = await convertToWavFile(blob);
          setHasRecording(true);
          setPreviewUrl((u) => {
            if (u) URL.revokeObjectURL(u);
            return URL.createObjectURL(wav);
          });
          setUploading(true);
          try {
            const uploaded = await uploadSampleDirect(wav);
            onAudioReady(uploaded);
            toast("Recording captured — ready to clone", "success");
          } catch (e) {
            toast(e instanceof Error ? e.message : "Upload failed — try again", "error");
            onAudioReady(null);
          } finally {
            setUploading(false);
          }
        } catch {
          toast("Could not process recording. Try uploading a file instead.", "error");
        }
      };

      recorder.start();
      setRecording(true);
      setElapsed(0);

      timerRef.current = setInterval(() => {
        setElapsed((prev) => {
          if (prev + 1 >= MAX_SECONDS) {
            stopRecording();
            return MAX_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      toast("Microphone access denied — use the upload zone instead", "error");
    }
  }

  function stopRecording() {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
    setRecording(false);
    cleanup();
  }

  function clearRecording() {
    setHasRecording(false);
    setElapsed(0);
    setPreviewUrl((u) => {
      if (u) URL.revokeObjectURL(u);
      return null;
    });
    onAudioReady(null);
  }

  const progress = Math.min((elapsed / MAX_SECONDS) * 100, 100);

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-medium">
          <AudioLines className="h-4 w-4 text-muted-foreground" /> Live Recorder
        </h3>
        {recording && (
          <span className="inline-flex items-center gap-2 rounded-full bg-destructive/10 px-3 py-1 text-xs font-medium text-destructive">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />
            Recording {formatDuration(elapsed)}
          </span>
        )}
      </div>

      {recording && (
        <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-foreground transition-all duration-1000"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {hasRecording ? (
        <div className="space-y-3">
          <audio src={previewUrl ?? undefined} controls className="w-full" />
          <div className="flex gap-2">
            <button
              onClick={clearRecording}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-card py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" /> Discard
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            {elapsed >= MIN_SECONDS
              ? "Recording ready for cloning."
              : `Tip: samples of ${MIN_SECONDS}s or longer give the best clones.`}
          </p>
        </div>
      ) : (
        <button
          onClick={recording ? stopRecording : startRecording}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-sm font-medium transition-all",
            recording
              ? "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/15"
              : "border-dashed border-border bg-muted/40 text-foreground hover:bg-muted"
          )}
        >
          {recording ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" /> Stop recording
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" /> Start recording
            </>
          )}
        </button>
      )}

      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Timer className="h-3.5 w-3.5" /> Auto-stops at {MAX_SECONDS}s ({MAX_SECONDS / 60} min) — 10s–2min
        recommended for instant cloning.
      </p>
    </div>
  );
}