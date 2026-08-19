"use client";

import { useCallback, useRef, useState } from "react";
import {
  Download,
  FileVideo,
  Loader2,
  RotateCcw,
  Scissors,
  Trash2,
  Upload,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import {
  OPERATIONS,
  OUTPUT_FORMATS,
  convertMedia,
  downloadBlob,
  resetFFmpeg,
  type MediaConverterConfig,
} from "@/lib/media-converter-engine";

const MAX_FILE_SIZE = 500 * 1024 * 1024;

export function MediaConverter() {
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [operation, setOperation] = useState<MediaConverterConfig["operation"]>("video-to-audio");
  const [outputFormat, setOutputFormat] = useState<MediaConverterConfig["outputFormat"]>("mp3");
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [fps, setFps] = useState(10);
  const [width, setWidth] = useState(480);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const formatsForOp = OUTPUT_FORMATS[operation] || ["mp4"];

  const clearAll = useCallback(() => {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setFile(null);
    setFileUrl(null);
    setResultBlob(null);
    setResultUrl(null);
    setDuration(0);
    setStartTime(0);
    setEndTime(0);
    setLogs([]);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.src = "";
    }
  }, [fileUrl, resultUrl]);

  const handleFiles = useCallback((files: FileList | File[] | null) => {
    if (!files) return;
    const f = Array.from(files).find((fl) => fl.type.startsWith("video/") || fl.type.startsWith("audio/") || /\.(mp4|webm|mov|avi|mkv|mp3|wav|aac|ogg|flac|m4a)$/i.test(fl.name));
    if (!f) {
      toast("Please select a video or audio file", "error");
      return;
    }
    if (f.size > MAX_FILE_SIZE) {
      toast("File too large (max 500MB)", "error");
      return;
    }
    clearAll();
    setFile(f);
    setFileUrl(URL.createObjectURL(f));
    setLogs([]);
    toast("File loaded", "success");
    if (videoRef.current) {
      videoRef.current.onloadedmetadata = () => {
        setDuration(videoRef.current?.duration || 0);
        setEndTime(videoRef.current?.duration || 0);
      };
    }
  }, [clearAll]);

  const runConversion = useCallback(async () => {
    if (!file) {
      toast("Add a video/audio file first", "info");
      return;
    }
    if (operation === "trim" && (startTime >= endTime || endTime <= 0)) {
      toast("Set valid start/end times", "error");
      return;
    }
    setBusy("converting");
    setProgress(0);
    setLogs([]);
    try {
      const blob = await convertMedia(file, {
        operation,
        outputFormat,
        startTime: operation === "trim" ? startTime : undefined,
        endTime: operation === "trim" ? endTime : undefined,
        fps,
        width,
      }, (pct) => setProgress(pct), (msg) => setLogs((l) => [...l, msg].slice(-20)));
      setResultBlob(blob);
      setResultUrl(URL.createObjectURL(blob));
      toast("Conversion complete", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Conversion failed", "error");
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [file, operation, outputFormat, startTime, endTime, fps, width]);

  const handleVideoLoad = useCallback(() => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
      setEndTime(videoRef.current.duration);
    }
  }, []);

  const formats = formatsForOp;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,400px)_1fr]">
      <div className="glass-card rounded-2xl p-5 space-y-5">
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-foreground">Input</h3>

          <div
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/40 px-4 py-8 text-center transition-colors",
              dragging && "border-accent bg-accent/5"
            )}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              dragDepth.current = Math.max(0, dragDepth.current - 1);
              if (dragDepth.current === 0) setDragging(false);
            }}
            onDragEnter={(e) => {
              e.preventDefault();
              dragDepth.current += 1;
              setDragging(true);
            }}
            onDrop={(e) => {
              e.preventDefault();
              dragDepth.current = 0;
              setDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
          >
            <FileVideo className={cn("h-8 w-8", dragging ? "text-accent" : "text-muted-foreground")} />
            <p className="text-sm text-muted-foreground">
              Drop video/audio here or{" "}
              <button
                type="button"
                className="font-medium text-foreground underline underline-offset-2"
                onClick={() => inputRef.current?.click()}
              >
                browse
              </button>
            </p>
            <input
              ref={inputRef}
              type="file"
              accept="video/*,audio/*,.mp4,.webm,.mov,.avi,.mkv,.mp3,.wav,.aac,.ogg,.flac,.m4a"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="mc-operation">Operation</Label>
            <Select id="mc-operation" value={operation} onChange={(e) => {
              const op = e.target.value as MediaConverterConfig["operation"];
              setOperation(op);
              setOutputFormat(OUTPUT_FORMATS[op][0] as MediaConverterConfig["outputFormat"]);
            }}>
              {OPERATIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="mc-format">Output format</Label>
            <Select id="mc-format" value={outputFormat} onChange={(e) => setOutputFormat(e.target.value as MediaConverterConfig["outputFormat"])}>
              {formats.map((f) => (
                <option key={f} value={f}>
                  {f.toUpperCase()}
                </option>
              ))}
            </Select>
          </div>

          {operation === "trim" && (
            <div className="space-y-2">
              <Label>Trim range</Label>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Start</span>
                    <span>{startTime.toFixed(1)}s / {duration.toFixed(1)}s</span>
                  </div>
                  <Slider
                    min={0}
                    max={duration || 300}
                    step={0.5}
                    value={startTime}
                    onValueChange={(v) => setStartTime(Math.min(v, endTime - 0.5))}
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>End</span>
                    <span>{endTime.toFixed(1)}s / {duration.toFixed(1)}s</span>
                  </div>
                  <Slider
                    min={0}
                    max={duration || 300}
                    step={0.5}
                    value={endTime}
                    onValueChange={(v) => setEndTime(Math.max(v, startTime + 0.5))}
                  />
                </div>
              </div>
            </div>
          )}

          {(operation === "gif") && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="mc-fps">FPS</Label>
                <Select id="mc-fps" value={String(fps)} onChange={(e) => setFps(Number(e.target.value))}>
                  {[5, 10, 12, 15, 20, 25, 30].map((v) => (
                    <option key={v} value={String(v)}>{v} fps</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="mc-width">Width</Label>
                <Select id="mc-width" value={String(width)} onChange={(e) => setWidth(Number(e.target.value))}>
                  {[240, 320, 480, 640, 720, 960].map((v) => (
                    <option key={v} value={String(v)}>{v}px</option>
                  ))}
                </Select>
              </div>
            </div>
          )}

          <Button
            type="button"
            className="w-full"
            onClick={runConversion}
            loading={busy === "converting"}
            disabled={!file}
          >
            <Zap className="h-4 w-4" />
            {busy === "converting" ? "Converting…" : "Convert"}
          </Button>

          {busy === "converting" && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Progress</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <details className="text-xs text-muted-foreground">
                <summary>FFmpeg log (last 20 lines)</summary>
                <pre className="mt-1 max-h-40 overflow-y-auto font-mono whitespace-pre-wrap">
                  {logs.join("\n") || "Waiting…"}
                </pre>
              </details>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {resultUrl ? (
          <>
            <div className="glass-card rounded-2xl p-4">
              <h3 className="mb-3 text-lg font-semibold text-foreground">Result</h3>
              {outputFormat === "gif" ? (
                <img
                  src={resultUrl}
                  alt="Result GIF"
                  className="max-w-full h-auto rounded-lg border border-border"
                />
              ) : (outputFormat as string) === "mp3" || (outputFormat as string) === "wav" || (outputFormat as string) === "aac" ? (
                <audio controls className="w-full" src={resultUrl} />
              ) : (
                <video controls className="w-full" src={resultUrl} onLoadedMetadata={handleVideoLoad} />
              )}
              <div className="flex flex-wrap gap-2 mt-4 justify-center">
                <Button
                  type="button"
                  onClick={() => {
                    if (resultBlob) downloadBlob(resultBlob, `converted-${Date.now()}.${outputFormat}`);
                  }}
                >
                  <Download className="h-4 w-4" />
                  Download
                </Button>
                <Button type="button" variant="secondary" onClick={clearAll}>
                  <RotateCcw className="h-4 w-4" />
                  Convert another
                </Button>
              </div>
            </div>
            <p className="text-center text-xs text-muted-foreground">
              Processing runs entirely in your browser using FFmpeg.wasm (single-threaded).
              First run downloads ~30MB core; subsequent runs are instant.
            </p>
          </>
        ) : file ? (
          <div className="space-y-4">
            <div className="glass-card rounded-2xl p-4">
              <h3 className="mb-3 text-lg font-semibold text-foreground">Preview</h3>
              <div className="relative aspect-video max-w-full">
                <video
                  ref={videoRef}
                  controls
                  className="w-full h-auto rounded-lg border border-border"
                  src={fileUrl || ""}
                  onLoadedMetadata={handleVideoLoad}
                />
              </div>
              <div className="flex flex-wrap gap-2 mt-3 justify-center">
                <Button type="button" variant="secondary" onClick={clearAll}>
                  <Trash2 className="h-4 w-4" />
                  Clear
                </Button>
              </div>
            </div>
            <p className="text-center text-xs text-muted-foreground">
              Select operation, adjust settings, click Convert.
            </p>
          </div>
        ) : (
          <div className="glass-card flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-2xl p-8 text-center">
            <FileVideo className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Add a video or audio file. Trim, convert, extract audio, or make GIFs — all locally with FFmpeg.wasm.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}