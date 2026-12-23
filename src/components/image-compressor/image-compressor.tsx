"use client";

import { useCallback, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileArchive,
  ImageDown,
  Loader2,
  Shrink,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/store/toast";
import { FileUpload } from "@/components/file-upload";
import { cn } from "@/lib/utils";
import {
  DEFAULT_CONFIG,
  FORMAT_OPTIONS,
  MAX_DIM_OPTIONS,
  compressFile,
  downloadAll,
  downloadFile,
  formatBytes,
  outputFileName,
  savedPercent,
  type CompressConfig,
  type OutputFormat,
} from "@/lib/image-compressor-engine";
import "./image-compressor.css";

interface QueueItem {
  id: number;
  file: File;
  previewUrl: string;
  status: "queued" | "compressing" | "done" | "error";
  progress: number;
  result?: File;
  error?: string;
}

let idCounter = 0;

export function ImageCompressor() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [config, setConfig] = useState<CompressConfig>(DEFAULT_CONFIG);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const addFiles = useCallback((fileList: FileList | File[] | null) => {
    if (!fileList) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) {
      toast("Only image files are supported", "error");
      return;
    }
    setItems((prev) => [
      ...prev,
      ...files.map((file) => ({
        id: ++idCounter,
        file,
        previewUrl: URL.createObjectURL(file),
        status: "queued" as const,
        progress: 0,
      })),
    ]);
  }, []);

  const removeItem = useCallback((id: number) => {
    setItems((prev) => {
      const item = prev.find((i) => i.id === id);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  }, []);

  const clearAll = useCallback(() => {
    setItems((prev) => {
      prev.forEach((i) => i.previewUrl && URL.revokeObjectURL(i.previewUrl));
      return [];
    });
  }, []);

  const updateItem = useCallback((id: number, patch: Partial<QueueItem>) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }, []);

  const compressAll = useCallback(async () => {
    const queue = items.filter((i) => i.status === "queued" || i.status === "error");
    if (queue.length === 0) {
      toast("Add some images first", "info");
      return;
    }
    setBusy(true);
    try {
      for (const item of queue) {
        updateItem(item.id, { status: "compressing", progress: 0, error: undefined });
        try {
          const result = await compressFile(item.file, config, (p) =>
            updateItem(item.id, { progress: Math.round(p) })
          );
          updateItem(item.id, { status: "done", progress: 100, result });
        } catch (err) {
          updateItem(item.id, {
            status: "error",
            error: err instanceof Error ? err.message : "Compression failed",
          });
        }
      }
      const doneCount = queue.filter((i) => i.status !== "error").length;
      toast(`Compressed ${doneCount} image${doneCount === 1 ? "" : "s"}`, "success");
    } finally {
      setBusy(false);
    }
  }, [items, config, updateItem]);

  const doneItems = items.filter((i) => i.status === "done" && i.result);
  const pendingCount = items.filter((i) => i.status !== "done").length;

  return (
    <div className="ic-compressor-root">
      <div className="ic-compressor-layout">
        {/* Controls column */}
        <div className="ic-compressor-panel">
          <div className="ic-compressor-section">
            <div className="ic-compressor-section-header">Settings</div>
            <div className="ic-compressor-section-body">
              <div className="ic-compressor-control-group">
                <div className="ic-compressor-control-label">
                  <Label>Target max size</Label>
                  <span className="ic-compressor-value-text">{config.maxSizeMB.toFixed(1)} MB</span>
                </div>
                <Slider
                  min={0.1}
                  max={10}
                  step={0.1}
                  value={config.maxSizeMB}
                  onValueChange={(v) => setConfig((c) => ({ ...c, maxSizeMB: v }))}
                />
              </div>

              <div className="ic-compressor-control-group">
                <Label htmlFor="ic-resize">Resize</Label>
                <Select
                  id="ic-resize"
                  value={String(config.maxWidthOrHeight)}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, maxWidthOrHeight: Number(e.target.value) }))
                  }
                >
                  {MAX_DIM_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="ic-compressor-control-group">
                <Label htmlFor="ic-format">Output format</Label>
                <Select
                  id="ic-format"
                  value={config.format}
                  onChange={(e) => setConfig((c) => ({ ...c, format: e.target.value as OutputFormat }))}
                >
                  {FORMAT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="ic-compressor-control-group">
                <div className="ic-compressor-control-label">
                  <Label>Quality</Label>
                  <span className="ic-compressor-value-text">{Math.round(config.quality * 100)}%</span>
                </div>
                <Slider
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={config.quality}
                  onValueChange={(v) => setConfig((c) => ({ ...c, quality: v }))}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label>Keep resolution</Label>
                <Switch
                  checked={config.keepResolution}
                  onCheckedChange={(v) => setConfig((c) => ({ ...c, keepResolution: v }))}
                />
              </div>
            </div>
          </div>

          <div className="ic-compressor-section">
            <div className="ic-compressor-section-header">Upload</div>
            <div className="ic-compressor-section-body">
              <div
                className={cn(
                  "ic-compressor-dropzone",
                  dragging && "dragging"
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
                  addFiles(e.dataTransfer.files);
                }}
              >
                <Upload className={cn("h-8 w-8", dragging ? "text-accent" : "text-muted-foreground")} />
                <p className="text-sm text-muted-foreground">
                  Drop images here or{" "}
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
                  multiple
                  className="hidden"
                  onChange={(e) => addFiles(e.target.files)}
                />
              </div>

              <FileUpload
                accept="image/*"
                multiple
                onFiles={addFiles}
                maxSize={100 * 1024 * 1024}
                maxFiles={50}
                label="Or tap to select images (mobile)"
                description="Supports JPG, PNG, WebP, GIF. Max 100MB each."
                showPreview={false}
              />

              <div className="ic-compressor-control-group">
                <Button
                  type="button"
                  className="w-full"
                  onClick={compressAll}
                  loading={busy}
                  disabled={items.length === 0}
                >
                  <Shrink className="h-4 w-4" />
                  {busy ? "Compressing…" : `Compress ${items.length} image${items.length === 1 ? "" : "s"}`}
                </Button>
              </div>

              {doneItems.length > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  disabled={busy}
                  onClick={() => downloadAll(doneItems.map((i) => i.result!))}
                >
                  <Download className="h-4 w-4" />
                  Download all ({doneItems.length})
                </Button>
              )}

              <p className="text-center text-xs text-muted-foreground">
                Compression runs entirely in your browser — images never leave your device.
              </p>
            </div>
          </div>
        </div>

        {/* Results column */}
        <div className="space-y-3">
          {items.length === 0 ? (
            <div className="ic-compressor-empty flex min-h-[300px] flex-col items-center justify-center gap-3 p-8 text-center">
              <ImageDown className="h-10 w-10 ic-compressor-empty-icon" />
              <p className="text-sm text-muted-foreground">
                Add images to compress. Batch, resize, convert and shrink — all locally.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {items.length} image{items.length === 1 ? "" : "s"}
                  {pendingCount > 0 && ` — ${pendingCount} pending`}
                </p>
                <button
                  type="button"
                  onClick={clearAll}
                  className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear all
                </button>
              </div>
              <div className="ic-compressor-results-list">
                {items.map((item) => (
                  <div key={item.id} className="ic-compressor-item">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-14 w-14 shrink-0 rounded-lg border border-border object-cover ic-item-thumb"
                    />
                    <div className="ic-compressor-item-meta min-w-0 flex-1 space-y-1">
                      <p className="truncate text-sm font-medium text-foreground">{item.file.name}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>{formatBytes(item.file.size)}</span>
                        {item.result && (
                          <>
                            <span className="text-muted-foreground/60">→</span>
                            <span className="ic-compressor-item-size text-accent">{formatBytes(item.result.size)}</span>
                            <span className="ic-compressor-item-savings font-medium text-emerald-600">
                              −{savedPercent(item.file.size, item.result.size)}%
                            </span>
                          </>
                        )}
                        {item.status === "error" && (
                          <span className="ic-compressor-item-error text-destructive">{item.error}</span>
                        )}
                      </div>
                      {item.status === "compressing" && (
                        <div className="ic-compressor-item-progress">
                          <div
                            className="ic-compressor-item-progress-fill"
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                      )}
                    </div>
                    <div className="ic-compressor-item-actions shrink-0 flex items-center gap-1.5">
                      {item.status === "done" && item.result && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              downloadFile(item.result!);
                              toast("Downloaded", "success");
                            }}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted"
                            aria-label="Download compressed image"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        </>
                      )}
                      {item.status === "compressing" && (
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                      )}
                      {item.status === "error" && (
                        <X className="h-5 w-5 text-destructive" />
                      )}
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="ic-compressor-item-action text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                        aria-label="Remove"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {doneItems.length > 0 && (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <FileArchive className="h-4 w-4" />
                  Compressed files are saved as “{outputFileName("image.jpg", config.format)}” style names.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
