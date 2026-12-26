"use client";

import { useCallback, useRef, useState } from "react";
import {
  Download,
  FileImage,
  ImagePlus,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import {
  DEVICE_OPTIONS,
  FORMAT_OPTIONS,
  MODEL_OPTIONS,
  downloadBlob,
  imageToDataUrl,
  removeBg,
  type BgRemoverConfig,
} from "@/lib/bg-remover-engine";
import "./bg-remover.css";

const MAX_FILE_SIZE = 20 * 1024 * 1024;

export function BgRemover() {
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [config, setConfig] = useState<BgRemoverConfig>({
    model: "isnet",
    device: "gpu",
    outputFormat: "image/png",
    outputQuality: 0.9,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ key: string; current: number; total: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const clearAll = useCallback(() => {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setFile(null);
    setFileUrl(null);
    setResultBlob(null);
    setResultUrl(null);
  }, [fileUrl, resultUrl]);

  const handleFiles = useCallback((files: FileList | File[] | null) => {
    if (!files) return;
    const f = Array.from(files).find((fl) => fl.type.startsWith("image/"));
    if (!f) {
      toast("Please select an image file", "error");
      return;
    }
    if (f.size > MAX_FILE_SIZE) {
      toast("File too large (max 20MB)", "error");
      return;
    }
    clearAll();
    setFile(f);
    setFileUrl(URL.createObjectURL(f));
    toast("Image loaded", "success");
  }, [clearAll]);

  const process = useCallback(async () => {
    if (!file) {
      toast("Add an image first", "info");
      return;
    }
    setBusy("processing");
    setProgress(null);
    try {
      const blob = await removeBg(file, {
        ...config,
        progress: (key, current, total) => {
          setProgress({ key, current, total });
        },
      });
      setResultBlob(blob);
      setResultUrl(URL.createObjectURL(blob));
      toast("Background removed", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to remove background", "error");
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [file, config]);

  return (
    <div className="bg-remover-root grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr]">
      <div className="bg-remover-input-panel space-y-5">
        <div className="space-y-4">
          <h3 className="bg-remover-section-title">Input</h3>

          <div
            className={cn(
              "bg-remover-drag-container",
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
            <Upload className={cn("h-8 w-8", dragging ? "text-accent" : "text-muted-foreground")} />
            <p className="text-sm text-muted-foreground">
              Drop an image here or{" "}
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
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>

          <div className="space-y-2">
            <Label>Model</Label>
            <Select value={config.model ?? "isnet"} onChange={(e) => setConfig((c) => ({ ...c, model: e.target.value as BgRemoverConfig["model"] }))}>
              {MODEL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label} — {o.hint}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Device</Label>
            <Select value={config.device ?? "gpu"} onChange={(e) => setConfig((c) => ({ ...c, device: e.target.value as BgRemoverConfig["device"] }))}>
              {DEVICE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label} — {o.hint}
                </option>
              ))}
            </Select>
            <p className="text-xs text-muted-foreground">
              GPU uses WebGPU if available; falls back to CPU. First run downloads ~40–80MB model.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="br-format">Output format</Label>
              <Select id="br-format" value={config.outputFormat ?? "image/png"} onChange={(e) => setConfig((c) => ({ ...c, outputFormat: e.target.value as BgRemoverConfig["outputFormat"] }))}>
                {FORMAT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="br-quality">Quality</Label>
              <Select id="br-quality" value={String(config.outputQuality ?? 0.9)} onChange={(e) => setConfig((c) => ({ ...c, outputQuality: Number(e.target.value) }))}>
                <option value="0.9">High (0.9)</option>
                <option value="0.8">Medium (0.8)</option>
                <option value="0.7">Lower (0.7)</option>
              </Select>
            </div>
          </div>

          <Button
            type="button"
            className="w-full"
            onClick={process}
            loading={busy === "processing"}
            disabled={!file}
          >
            <Zap className="h-4 w-4" />
            {busy === "processing" ? "Removing…" : "Remove Background"}
          </Button>

          {progress && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Downloading {progress.key}</span>
                <span>{progress.current}/{progress.total}</span>
              </div>
              <div className="bg-remover-progress-bar">
                <div
                  className="bg-remover-progress-fill"
                  style={{ width: `${((progress.current / progress.total) * 100).toFixed(0)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {resultUrl ? (
          <>
            <div className="bg-remorer-result-card space-y-4">
              <h3 className="mb-3 bg-remover-section-title">Result</h3>
              <div className="relative aspect-square max-w-md mx-auto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resultUrl}
                  alt="Background removed"
                  className="bg-remover-preview w-full h-full object-contain rounded-lg border border-border"
                />
              </div>
              <div className="flex flex-wrap gap-2 mt-4 justify-center">
                <Button
                  type="button"
                  onClick={() => {
                    if (resultBlob) downloadBlob(resultBlob, `bg-removed-${Date.now()}.png`);
                  }}
                >
                  <Download className="h-4 w-4" />
                  Download PNG
                </Button>
                <Button type="button" variant="secondary" onClick={clearAll}>
                  <RotateCcw className="h-4 w-4" />
                  Process another
                </Button>
              </div>
            </div>
            <p className="text-center text-xs text-muted-foreground">
              Processing runs entirely in your browser — images never leave your device.
            </p>
          </>
        ) : file ? (
          <div className="space-y-4">
            <div className="glass-card rounded-2xl p-4">
              <h3 className="mb-3 text-lg font-semibold text-foreground">Preview</h3>
              <div className="relative aspect-square max-w-md mx-auto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={fileUrl || ""}
                  alt="Original"
                  className="w-full h-full object-contain rounded-lg border border-border"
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
              Adjust settings above and click Remove Background.
            </p>
          </div>
        ) : (
          <div className="glass-card flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-2xl p-8 text-center">
            <ImagePlus className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Add an image to remove its background. Runs locally in your browser using ONNX.
            </p>
          </div>
        )}

        {busy === "processing" && (
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Processing… (first run downloads model, subsequent runs are faster)
          </p>
        )}
      </div>
    </div>
  );
}

function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return <label className="text-sm font-medium text-foreground" htmlFor={htmlFor}>{children}</label>;
}