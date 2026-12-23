"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Images,
  Upload,
  Columns3,
  Rows3,
  LayoutGrid,
  RotateCw,
  FlipHorizontal2,
  FlipVertical2,
  Copy,
  Download,
  Trash2,
  X,
  Loader2,
  ArrowUp,
  ArrowDown,
  ClipboardPaste,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import {
  DEFAULT_OPTIONS,
  ASPECT_RATIOS,
  SIZING_OPTIONS,
  FORMAT_OPTIONS,
  MAX_PX_OPTIONS,
  effectiveDims,
  renderCombiner,
  combineToBlob,
  decodeImageFile,
  extFor,
  type CombinerImage,
  type CombinerOptions,
  type ExportFormat,
  type Layout,
} from "@/lib/image-combiner-engine";

const LAYOUTS: Array<{ value: Layout; label: string; icon: typeof Columns3 }> = [
  { value: "horizontal", label: "Horizontal", icon: Columns3 },
  { value: "vertical", label: "Vertical", icon: Rows3 },
  { value: "grid", label: "Grid", icon: LayoutGrid },
];

function Thumb({
  image,
  selected,
  onClick,
  onDragStart,
  onDragOver,
  onDrop,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  index,
}: {
  image: CombinerImage;
  selected: boolean;
  onClick: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onTouchStart?: (e: React.TouchEvent) => void;
  onTouchMove?: (e: React.TouchEvent) => void;
  onTouchEnd?: (e: React.TouchEvent) => void;
  index: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const eff = effectiveDims(image);
    const size = 56;
    const scale = Math.min(1, size / Math.max(eff.w, eff.h));
    c.width = Math.max(1, Math.round(eff.w * scale));
    c.height = Math.max(1, Math.round(eff.h * scale));
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.translate(c.width / 2, c.height / 2);
    const rad = (((Math.round(image.rotate) % 360) + 360) % 360) * (Math.PI / 180);
    ctx.rotate(rad);
    ctx.scale(image.flipH ? -1 : 1, image.flipV ? -1 : 1);
    const dw = image.width * (c.width / eff.w);
    const dh = image.height * (c.width / eff.w);
    ctx.drawImage(image.source, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }, [image]);

  return (
    <button
      type="button"
      draggable
      onClick={onClick}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      title={image.name}
      data-thumb-index={index}
      className={cn(
        "group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border transition-all",
        "bg-[#191927] border-[#303044]",
        selected
          ? "border-[#7C3AED] ring-2 ring-[#7C3AED]/50"
          : "hover:border-[#A78BFA]",
      )}
    >
      <canvas ref={ref} className="max-h-full max-w-full" />
      <span className="absolute bottom-0 right-0 rounded-tl bg-black/60 px-1 text-[9px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
        {image.width}×{image.height}
      </span>
    </button>
  );
}

function ControlRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-medium text-[#A1A1B5]">{label}</span>
      {children}
    </div>
  );
}

export function ImageCombiner() {
  const [images, setImages] = useState<CombinerImage[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [opts, setOpts] = useState<CombinerOptions>({ ...DEFAULT_OPTIONS });
  const [format, setFormat] = useState<ExportFormat>("png");
  const [quality, setQuality] = useState(92);
  const [exporting, setExporting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const setOpt = useCallback((patch: Partial<CombinerOptions>) => {
    setOpts((o) => ({ ...o, ...patch }));
  }, []);

  const addFiles = useCallback(async (files: File[]) => {
    const imageFiles = files.filter(
      (f) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name)
    );
    if (imageFiles.length === 0) {
      toast("No supported images found", "error");
      return;
    }
    const loaded: CombinerImage[] = [];
    let failed = 0;
    for (const file of imageFiles) {
      try {
        loaded.push(await decodeImageFile(file));
      } catch {
        failed += 1;
      }
    }
    if (loaded.length > 0) {
      setImages((prev) => [...prev, ...loaded]);
      setSelectedId(loaded[loaded.length - 1].id);
      toast(loaded.length === 1 ? "Image added" : `${loaded.length} images added`, "success");
    }
    if (failed > 0) toast(`${failed} image${failed > 1 ? "s" : ""} could not be read`, "error");
  }, []);

  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of items) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) void addFiles(files);
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addFiles]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderCombiner(canvas, images, opts, 1400);
  }, [images, opts]);

  const selected = images.find((img) => img.id === selectedId) ?? null;
  const selectedIndex = selected ? images.findIndex((img) => img.id === selectedId) : -1;

  function remove(id: string) {
    setImages((prev) => prev.filter((img) => img.id !== id));
    if (selectedId === id) setSelectedId(null);
  }

  function updateSelected(update: (img: CombinerImage) => CombinerImage) {
    if (!selectedId) return;
    setImages((prev) => prev.map((img) => (img.id === selectedId ? update(img) : img)));
  }

  function moveSelected(dir: -1 | 1) {
    if (selectedIndex < 0) return;
    const target = selectedIndex + dir;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(selectedIndex, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  function onThumbDrop(e: React.DragEvent, index: number) {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) {
      setDragIndex(null);
      return;
    }
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(index, 0, moved);
      return next;
    });
    setDragIndex(null);
  }

  async function copy() {
    if (images.length === 0) return;
    try {
      const blob = await combineToBlob(images, opts, "png", quality / 100);
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      toast("Copied to clipboard", "success");
    } catch {
      toast("Clipboard copy is not supported in this browser — use Download", "error");
    }
  }

  async function download() {
    if (images.length === 0) return;
    setExporting(true);
    try {
      const blob = await combineToBlob(images, opts, format, quality / 100);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `combined.${extFor(format)}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast("Image saved", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Export failed", "error");
    } finally {
      setExporting(false);
    }
  }

  function clearAll() {
    setImages([]);
    setSelectedId(null);
  }

  return (
    <div className="min-h-screen bg-[#090912] text-[#F4F2FF] px-4 py-8 sm:px-6 lg:px-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = e.target.files;
          if (files && files.length > 0) void addFiles(Array.from(files));
          e.target.value = "";
        }}
      />

      <div className="mx-auto max-w-6xl space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#F4F2FF]">
            Image Combiner
          </h1>
          <p className="mx-auto max-w-2xl text-sm text-[#A1A1B5] sm:text-base">
            Merge photos, screenshots and pictures into one image — side by side, stacked, or in a
            grid. Everything stays in your browser; nothing is uploaded.
          </p>
        </div>

        <div className="bg-[#10101B] border border-[#303044] rounded-xl p-4 sm:p-6">
          <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="default"
                  size="sm"
                  className="bg-[#7C3AED] text-[#F4F2FF] hover:bg-[#6D28D9]"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" /> Add images
                </Button>
                {images.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[#A1A1B5] hover:text-[#F4F2FF] hover:bg-[#191927]"
                    onClick={clearAll}
                  >
                    <Trash2 className="h-4 w-4" /> Clear
                  </Button>
                )}
              </div>

              <div className="space-y-4">
                <ControlRow label="Layout">
                  <div className="flex gap-1 rounded-lg bg-[#191927] p-1 border border-[#303044]">
                    {LAYOUTS.map(({ value, label, icon: Icon }) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setOpt({ layout: value })}
                        className={cn(
                          "flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
                          opts.layout === value
                            ? "bg-[#7C3AED] text-[#F4F2FF] shadow-sm"
                            : "text-[#A1A1B5] hover:text-[#F4F2FF] hover:bg-[#303044]"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" /> {label}
                      </button>
                    ))}
                  </div>
                </ControlRow>

                {opts.layout === "grid" && (
                  <ControlRow label={`Columns · ${opts.columns}`}>
                    <Slider
                      min={1}
                      max={Math.max(1, Math.min(8, images.length || 1))}
                      value={Math.min(opts.columns, Math.max(1, images.length || 1))}
                      onValueChange={(v) => setOpt({ columns: v })}
                      className="bg-[#191927] border-[#303044]"
                    />
                  </ControlRow>
                )}

                <ControlRow label="Sizing">
                  <Select
                    value={opts.sizing}
                    onChange={(e) => setOpt({ sizing: e.target.value as CombinerOptions["sizing"] })}
                    className="bg-[#191927] border-[#303044] text-[#F4F2FF] focus:border-[#7C3AED] focus:ring-[#7C3AED]"
                  >
                    {SIZING_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </ControlRow>

                <ControlRow label={`Spacing · ${opts.spacing}px`}>
                  <Slider
                    min={0}
                    max={100}
                    value={opts.spacing}
                    onValueChange={(v) => setOpt({ spacing: v })}
                    className="bg-[#191927] border-[#303044]"
                  />
                </ControlRow>

                <ControlRow label={`Border · ${opts.borderWidth}px`}>
                  <Slider
                    min={0}
                    max={30}
                    value={opts.borderWidth}
                    onValueChange={(v) => setOpt({ borderWidth: v })}
                    className="bg-[#191927] border-[#303044]"
                  />
                </ControlRow>

                {opts.borderWidth > 0 && (
                  <ControlRow label="Border color">
                    <input
                      type="color"
                      value={opts.borderColor}
                      onChange={(e) => setOpt({ borderColor: e.target.value })}
                      className="h-9 w-full cursor-pointer rounded-lg border border-[#303044] bg-[#191927]"
                    />
                  </ControlRow>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#A1A1B5]">Background</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={opts.backgroundColor}
                      onChange={(e) => setOpt({ backgroundColor: e.target.value })}
                      disabled={opts.transparent}
                      className="h-9 w-12 cursor-pointer rounded-lg border border-[#303044] bg-[#191927] disabled:opacity-40"
                    />
                    <Switch
                      checked={opts.transparent}
                      onCheckedChange={(c) => setOpt({ transparent: c })}
                      aria-label="Transparent background"
                      className="data-[state=checked]:bg-[#7C3AED] data-[state=unchecked]:bg-[#303044]"
                    />
                    <span className="text-xs text-[#A1A1B5]">Transparent</span>
                  </div>
                </div>

                <ControlRow label={`Rounded corners · ${opts.radius}px`}>
                  <Slider
                    min={0}
                    max={100}
                    value={opts.radius}
                    onValueChange={(v) => setOpt({ radius: v })}
                    className="bg-[#191927] border-[#303044]"
                  />
                </ControlRow>

                <ControlRow label="Aspect ratio">
                  <Select
                    value={opts.aspect}
                    onChange={(e) => setOpt({ aspect: e.target.value as CombinerOptions["aspect"] })}
                    className="bg-[#191927] border-[#303044] text-[#F4F2FF] focus:border-[#7C3AED] focus:ring-[#7C3AED]"
                  >
                    {ASPECT_RATIOS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </ControlRow>

                <ControlRow label="Format">
                  <Select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as ExportFormat)}
                    className="bg-[#191927] border-[#303044] text-[#F4F2FF] focus:border-[#7C3AED] focus:ring-[#7C3AED]"
                  >
                    {FORMAT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </ControlRow>

                {format !== "png" && (
                  <ControlRow label={`Quality · ${quality}%`}>
                    <Slider
                      min={10}
                      max={100}
                      value={quality}
                      onValueChange={setQuality}
                      className="bg-[#191927] border-[#303044]"
                    />
                  </ControlRow>
                )}

                <ControlRow label="Max size">
                  <Select
                    value={String(opts.maxPx)}
                    onChange={(e) => setOpt({ maxPx: Number(e.target.value) })}
                    className="bg-[#191927] border-[#303044] text-[#F4F2FF] focus:border-[#7C3AED] focus:ring-[#7C3AED]"
                  >
                    {MAX_PX_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {v >= 8000 ? `${v}+ px` : `${v} px`}
                      </option>
                    ))}
                  </Select>
                </ControlRow>
              </div>

              <div className="rounded-lg border border-[#303044] bg-[#191927]/50 p-3 text-xs leading-relaxed text-[#A1A1B5]">
                <p className="flex items-start gap-2">
                  <ClipboardPaste className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22D3EE]" />
                  <span>
                    Paste an image with Ctrl+V, or drag &amp; drop files anywhere in this card.
                    Everything stays in your browser — nothing is uploaded.
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    void addFiles(Array.from(e.dataTransfer.files));
                  }
                }}
                className={cn(
                  "relative flex min-h-[320px] flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition-all",
                  dragOver
                    ? "border-[#7C3AED] bg-[#191927]"
                    : "border-[#303044] bg-[#10101B]",
                )}
              >
                {images.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center gap-3 px-6 py-10 text-center"
                  >
                    <Images className="h-12 w-12 text-[#A1A1B5]" />
                    <div>
                      <p className="text-sm font-medium text-[#F4F2FF]">Add images to combine</p>
                      <p className="mt-1 text-xs text-[#A1A1B5]">
                        Drop files here, click to browse, or paste with Ctrl+V
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#303044] bg-[#191927] px-3 py-1 text-xs text-[#A1A1B5]">
                      <Upload className="h-3.5 w-3.5" /> JPG · PNG · WebP · GIF
                    </span>
                  </button>
                ) : (
                  <canvas
                    ref={canvasRef}
                    className="max-h-[70vh] border border-[#303044] rounded-lg"
                    style={{ maxWidth: "100%", width: "auto", height: "auto" }}
                  />
                )}
              </div>

              {images.length > 0 && (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-[#303044] text-[#F4F2FF] hover:bg-[#191927] hover:border-[#A78BFA]"
                      onClick={() => void copy()}
                    >
                      <Copy className="h-4 w-4" /> Copy
                    </Button>
                    <Button
                      variant="default"
                      size="sm"
                      className="bg-[#7C3AED] text-[#F4F2FF] hover:bg-[#6D28D9]"
                      loading={exporting}
                      onClick={() => void download()}
                    >
                      <Download className="h-4 w-4" /> Download {format.toUpperCase()}
                    </Button>
                    <span className="ml-auto text-xs text-[#A1A1B5]">
                      {images.length} image{images.length > 1 ? "s" : ""}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[#A1A1B5] hover:text-[#F4F2FF] hover:bg-[#191927]"
                      disabled={selectedIndex < 0 || selectedIndex === 0}
                      onClick={() => moveSelected(-1)}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[#A1A1B5] hover:text-[#F4F2FF] hover:bg-[#191927]"
                      disabled={selectedIndex < 0 || selectedIndex === images.length - 1}
                      onClick={() => moveSelected(1)}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <span className="text-xs text-[#A1A1B5]">
                      {selected ? "Drag or use arrows to reorder" : "Click an image to select it"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#303044] bg-[#191927]/50 p-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[#A1A1B5] hover:text-[#F4F2FF] hover:bg-[#303044]"
                      disabled={!selected}
                      onClick={() => updateSelected((img) => ({ ...img, rotate: img.rotate + 90 }))}
                    >
                      <RotateCw className="h-4 w-4" /> Rotate
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[#A1A1B5] hover:text-[#F4F2FF] hover:bg-[#303044]"
                      disabled={!selected}
                      onClick={() => updateSelected((img) => ({ ...img, flipH: !img.flipH }))}
                    >
                      <FlipHorizontal2 className="h-4 w-4" /> Flip H
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[#A1A1B5] hover:text-[#F4F2FF] hover:bg-[#303044]"
                      disabled={!selected}
                      onClick={() => updateSelected((img) => ({ ...img, flipV: !img.flipV }))}
                    >
                      <FlipVertical2 className="h-4 w-4" /> Flip V
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[#A1A1B5] hover:text-[#F4F2FF] hover:bg-[#303044]"
                      disabled={!selected}
                      onClick={() => {
                        if (!selected) return;
                        const newId = crypto.randomUUID();
                        setImages((prev) => {
                          const idx = prev.findIndex((img) => img.id === selected.id);
                          if (idx < 0) return prev;
                          const copy: CombinerImage = { ...selected, id: newId };
                          const next = [...prev];
                          next.splice(idx + 1, 0, copy);
                          return next;
                        });
                        setSelectedId(newId);
                      }}
                    >
                      <Copy className="h-4 w-4" /> Duplicate
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[#A1A1B5] hover:text-[#F4F2FF] hover:bg-[#303044]"
                      disabled={!selected}
                      onClick={() => {
                        if (selected) remove(selected.id);
                      }}
                    >
                      <X className="h-4 w-4" /> Remove
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-2 touch-none">
                    {images.map((img, i) => (
                      <Thumb
                        key={img.id}
                        image={img}
                        selected={img.id === selectedId}
                        onClick={() => setSelectedId(img.id)}
                        onDragStart={() => setDragIndex(i)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => onThumbDrop(e, i)}
                        onTouchStart={(e) => { e.preventDefault(); dragIndexRef.current = i; setDragIndex(i); }}
                        onTouchMove={(e) => {
                          const touch = e.touches[0];
                          const element = document.elementFromPoint(touch.clientX, touch.clientY);
                          if (element) {
                            const targetThumb = element.closest('[data-thumb-index]');
                            if (targetThumb) {
                              const targetIndex = Number(targetThumb.getAttribute('data-thumb-index'));
                              const from = dragIndexRef.current;
                              if (from !== null && targetIndex !== from) {
                                setImages((prev) => {
                                  const next = [...prev];
                                  const [moved] = next.splice(from, 1);
                                  next.splice(targetIndex, 0, moved);
                                  return next;
                                });
                                dragIndexRef.current = targetIndex;
                                setDragIndex(targetIndex);
                              }
                            }
                          }
                        }}
                        onTouchEnd={() => { dragIndexRef.current = null; setDragIndex(null); }}
                        index={i}
                      />
                    ))}
                  </div>
                </>
              )}

              {exporting && (
                <div className="flex items-center gap-2 text-xs text-[#A1A1B5]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#22D3EE]" /> Rendering full-size image…
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
