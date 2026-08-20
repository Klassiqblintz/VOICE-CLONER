"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Copy,
  Download,
  FileText,
  Mic,
  RotateCcw,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { toast } from "@/store/toast";
import {
  downloadText,
  fileNameFromSource,
  formatDuration,
  segmentsToSrt,
  segmentsToTxt,
} from "@/lib/transcribe-utils";
import { FileUpload } from "@/components/file-upload";

const MODEL_OPTIONS = [
  { value: "whisper-large-v3", label: "whisper-large-v3 (best quality)" },
  { value: "whisper-large-v3-turbo", label: "whisper-large-v3-turbo (faster, cheaper)" },
];

const MAX_FILE_SIZE = 25 * 1024 * 1024;

interface Segment {
  id: number;
  start: number;
  end: number;
  text: string;
}

export function Transcribe() {
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const [model, setModel] = useState<"whisper-large-v3" | "whisper-large-v3-turbo">("whisper-large-v3");
  const [transcript, setTranscript] = useState<string | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recordIntervalRef = useRef<number | undefined>(undefined);

  const clearFile = useCallback(() => {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    setFile(null);
    setFileUrl(null);
    setTranscript(null);
    setSegments([]);
    setError(null);
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.src = "";
    }
  }, [fileUrl]);

  const handleFiles = useCallback((files: FileList | File[] | null) => {
    if (!files) return;
    const f = Array.from(files).find((fl) => fl.type.startsWith("audio/") || /\.(mp3|wav|ogg|webm|m4a|flac|aac)$/i.test(fl.name));
    if (!f) {
      toast("Please select an audio file", "error");
      return;
    }
    if (f.size > MAX_FILE_SIZE) {
      toast("File too large (max 25MB)", "error");
      return;
    }
    clearFile();
    setFile(f);
    setFileUrl(URL.createObjectURL(f));
    toast("File loaded", "success");
  }, [clearFile]);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || "audio/webm" });
        const recordedFile = new File([blob], `recording-${Date.now()}.webm`, { type: blob.type });
        clearFile();
        setFile(recordedFile);
        setFileUrl(URL.createObjectURL(recordedFile));
        toast("Recording complete", "success");
      };
      mediaRecorderRef.current = recorder;
      recorder.start(1000);
      setRecording(true);
      setRecordTime(0);
      recordIntervalRef.current = window.setInterval(() => setRecordTime((t) => t + 1), 1000);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not start recording", "error");
    }
  }, [clearFile]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
    }
    if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
    setRecording(false);
  }, []);

  const transcribe = useCallback(async () => {
    if (!file) {
      toast("Add an audio file or record first", "info");
      return;
    }
    setError(null);
    setBusy("transcribe");
    try {
      const form = new FormData();
      form.append("audio", file);
      form.append("model", model);
      const resp = await fetch("/api/transcribe", {
        method: "POST",
        body: form,
      });
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}));
        throw new Error(data.error || `Transcription failed (${resp.status})`);
      }
      const data = await resp.json();
      setTranscript(data.text);
      setSegments(data.segments || []);
      toast("Transcription complete", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed");
      toast(err instanceof Error ? err.message : "Transcription failed", "error");
    } finally {
      setBusy(null);
    }
  }, [file, model]);

  useEffect(() => {
    if (fileUrl) {
      const audio = new Audio(fileUrl);
      audioElRef.current = audio;
      return () => {
        audio.pause();
        audio.src = "";
      };
    }
  }, [fileUrl]);

  const exportSrt = useCallback(() => {
    if (!segments.length) return;
    const srt = segmentsToSrt(segments);
    const name = fileNameFromSource(file?.name || "transcript") + ".srt";
    downloadText(srt, name);
    toast("SRT downloaded", "success");
  }, [segments, file]);

  const exportTxt = useCallback(() => {
    if (!segments.length) return;
    const txt = segmentsToTxt(segments);
    const name = fileNameFromSource(file?.name || "transcript") + ".txt";
    downloadText(txt, name);
    toast("TXT downloaded", "success");
  }, [segments, file]);

  const copyFullText = useCallback(() => {
    if (!transcript) return;
    navigator.clipboard.writeText(transcript);
    toast("Full transcript copied", "success");
  }, [transcript]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr]">
      <div className="glass-card rounded-2xl p-5 space-y-5">
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-foreground">Input</h3>

          <div
            className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/40 px-4 py-8 text-center transition-colors"
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFiles(e.dataTransfer.files);
            }}
          >
            <Upload className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Drop audio here or{" "}
              <button
                type="button"
                className="font-medium text-foreground underline underline-offset-2"
                onClick={() => document.getElementById("audio-input")?.click()}
              >
                browse
              </button>
            </p>
            <input
              id="audio-input"
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.webm,.m4a,.flac,.aac"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>

          <FileUpload
            accept="audio/*,.mp3,.wav,.ogg,.webm,.m4a,.flac,.aac"
            onFiles={handleFiles}
            maxSize={MAX_FILE_SIZE}
            maxFiles={1}
            label="Or tap to select audio (mobile)"
            description="Supports MP3, WAV, OGG, WebM, M4A, FLAC, AAC. Max 25MB."
            showPreview={false}
          />

          {recording ? (
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-3">
                <span className="text-2xl font-mono tabular-nums text-foreground">
                  {formatDuration(recordTime)}
                </span>
                <Button type="button" variant="destructive" onClick={stopRecording} className="h-12 w-12">
                  <Square className="h-6 w-6" />
                </Button>
              </div>
              <p className="text-center text-xs text-muted-foreground">Recording… click stop when done</p>
            </div>
          ) : file ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
                <span className="text-xs text-muted-foreground">{formatDuration(0)}</span>
              </div>
              <audio controls className="w-full" src={fileUrl || ""} />
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={clearFile}>
                  <Trash2 className="h-4 w-4" />
                  Clear
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={startRecording}>
                  <Mic className="h-4 w-4" />
                  Record instead
                </Button>
              </div>
            </div>
          ) : (
            <Button type="button" variant="secondary" className="w-full" onClick={startRecording}>
              <Mic className="h-4 w-4" />
              Start recording
            </Button>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Model</label>
            <Select value={model} onChange={(e) => setModel(e.target.value as typeof model)}>
              {MODEL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
            <p className="text-xs text-muted-foreground">
              Free tier: 2,000 requests/day, ~8h audio/day, max 25MB per file
            </p>
          </div>

          <Button
            type="button"
            className="w-full"
            onClick={transcribe}
            loading={busy === "transcribe"}
            disabled={!file}
          >
            <FileText className="h-4 w-4" />
            {busy === "transcribe" ? "Transcribing…" : "Transcribe"}
          </Button>
        </div>

        {error && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-center text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      <div className="space-y-4">
        {transcript === null ? (
          <div className="glass-card flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-2xl p-8 text-center">
            <FileText className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Add an audio file or record one, then click Transcribe. Results appear here with
              timestamps.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-foreground">Transcript</h3>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={exportTxt}>
                  <Download className="h-4 w-4" />
                  .txt
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={exportSrt}>
                  <Download className="h-4 w-4" />
                  .srt
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={copyFullText}>
                  <Copy className="h-4 w-4" />
                  Copy
                </Button>
              </div>
            </div>
            <div className="glass-card max-h-[500px] overflow-y-auto rounded-2xl p-4">
              <p className="whitespace-pre-wrap text-sm text-foreground">{transcript}</p>
            </div>
            {segments.length > 0 && (
              <details className="glass-card rounded-2xl p-4">
                <summary className="font-medium text-foreground cursor-pointer flex items-center gap-2">
                  <RotateCcw className="h-4 w-4" />
                  Segments ({segments.length})
                </summary>
                <div className="mt-3 space-y-2 max-h-[400px] overflow-y-auto">
                  {segments.map((seg) => (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => { const el = audioElRef.current; if (!el) return; el.pause(); el.currentTime = seg.start; el.play().catch(() => {}); }}
                      className="text-left rounded-lg border border-border bg-card p-3 transition-colors hover:bg-muted text-sm text-foreground"
                    >
                      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                        <span>{formatDuration(seg.start)} → {formatDuration(seg.end)}</span>
                        <span>{((seg.end - seg.start).toFixed(1))}s</span>
                      </div>
                      <p className="text-foreground">{seg.text}</p>
                    </button>
                  ))}
                </div>
              </details>
            )}
          </>
        )}
      </div>
    </div>
  );
}