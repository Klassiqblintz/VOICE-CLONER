"use client";

import { useCallback, useRef, useState } from "react";
import { UploadCloud, FileAudio, X, CheckCircle2, AlertCircle, Music2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/store/toast";
import { readAudioDuration, formatDuration } from "@/lib/audio";
import { uploadSampleDirect, type UploadedSample } from "@/lib/client-storage";

const ACCEPTED = [".mp3", ".wav", ".m4a", ".mp4"];
const ACCEPTED_TYPES = [
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "audio/aac",
  "audio/ogg",
  "audio/webm",
  "video/mp4",
];
const MAX_SECONDS = 120;
const MIN_SECONDS = 10;

export function UploadZone({ onAudioReady }: { onAudioReady: (upload: UploadedSample | null) => void }) {
  const [dragOver, setDragOver] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const validate = useCallback(
    async (f: File) => {
      const ext = "." + (f.name.split(".").pop() ?? "").toLowerCase();
      if (!ACCEPTED.includes(ext) && !ACCEPTED_TYPES.includes(f.type)) {
        toast("Unsupported format — use .mp3, .wav, .m4a or .mp4", "error");
        return;
      }

      let d: number;
      try {
        d = await readAudioDuration(f);
      } catch {
        toast("Could not read the audio file", "error");
        return;
      }

      setDuration(d);
      if (d < MIN_SECONDS || d > MAX_SECONDS) {
        toast(`Sample must be ${MIN_SECONDS}s–${MAX_SECONDS}s (this one is ${formatDuration(d)})`, "error");
        setFile(null);
        return;
      }

      setFile(f);
      setPreviewUrl((u) => {
        if (u) URL.revokeObjectURL(u);
        return URL.createObjectURL(f);
      });

      setUploading(true);
      try {
        const uploaded = await uploadSampleDirect(f);
        onAudioReady(uploaded);
        toast("Sample uploaded — ready to clone", "success");
      } catch (e) {
        toast(e instanceof Error ? e.message : "Upload failed — try again", "error");
        setFile(null);
        setDuration(null);
        onAudioReady(null);
      } finally {
        setUploading(false);
      }
    },
    [onAudioReady]
  );

  function clear() {
    setFile(null);
    setDuration(null);
    setPreviewUrl((u) => {
      if (u) URL.revokeObjectURL(u);
      return null;
    });
    onAudioReady(null);
  }

  const isVideo = file?.type.startsWith("video/");

  return (
    <div className="glass-card rounded-2xl p-5">
      <h3 className="mb-4 flex items-center gap-2 font-medium">
        <UploadCloud className="h-4 w-4 text-muted-foreground" /> Upload Sample
      </h3>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(",")}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void validate(f);
          e.target.value = "";
        }}
      />

      {file ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-600/30 bg-emerald-500/10 p-3">
            <FileAudio className="h-8 w-8 shrink-0 text-emerald-600" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-emerald-700">
                {(file.size / 1024 / 1024).toFixed(1)} MB{duration ? ` · ${formatDuration(duration)}` : ""}
              </p>
            </div>
            {uploading ? (
              <Loader2 className="h-5 w-5 shrink-0 animate-spin text-emerald-600" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={clear}
              disabled={uploading}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-card py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-destructive disabled:opacity-50"
            >
              <X className="h-4 w-4" /> {uploading ? "Uploading…" : "Remove"}
            </button>
          </div>
          {isVideo ? (
            <video src={previewUrl ?? undefined} controls className="w-full" />
          ) : (
            <audio src={previewUrl ?? undefined} controls className="w-full" />
          )}
        </div>
      ) : (
        <button
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void validate(f);
          }}
          className={cn(
            "flex w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-all",
            dragOver
              ? "border-foreground bg-muted"
              : "border-border bg-muted/40 hover:border-muted-foreground/50 hover:bg-muted"
          )}
        >
          <Music2 className={cn("h-10 w-10", dragOver ? "text-foreground" : "text-muted-foreground")} />
          <div>
            <p className="text-sm font-medium">Drag & drop your voice sample</p>
            <p className="mt-1 text-xs text-muted-foreground">
              or click to browse · .mp3, .wav, .m4a, .mp4
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
            <AlertCircle className="h-3.5 w-3.5" /> Must be {MIN_SECONDS}s–{MAX_SECONDS}s
          </span>
        </button>
      )}
    </div>
  );
}
