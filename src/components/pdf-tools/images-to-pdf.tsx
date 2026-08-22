"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import { saveBytes } from "@/lib/pdf-tools-engine";
import {
  imagesToPdf,
  readImageInput,
  type ImageInput,
  type ImagesToPdfOptions,
} from "@/lib/pdf-convert-engine";

let imgCounter = 0;

interface Item extends ImageInput {
  id: number;
}

export function ImagesToPdf() {
  const [items, setItems] = useState<Item[]>([]);
  const [opts, setOpts] = useState<ImagesToPdfOptions>({ pageSize: "fit", orientation: "auto", marginPt: 0 });
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    return () => items.forEach((i) => URL.revokeObjectURL(i.previewUrl));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addImages = useCallback(async (fileList: FileList | File[] | null) => {
    if (!fileList) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) {
      toast("Only image files are supported", "error");
      return;
    }
    try {
      const inputs = await Promise.all(files.map(readImageInput));
      setItems((prev) => [...prev, ...inputs.map((i) => ({ ...i, id: ++imgCounter }))]);
      toast(`Added ${files.length} image${files.length === 1 ? "" : "s"}`, "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to read images", "error");
    }
  }, []);

  const removeItem = useCallback((id: number) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  }, []);

  const moveItem = useCallback((id: number, dir: -1 | 1) => {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }, []);

  const convert = useCallback(async () => {
    if (items.length === 0) return;
    setBusy(true);
    try {
      const bytes = await imagesToPdf(items, opts);
      const name = items.length === 1 ? `${items[0].file.name.replace(/\.[^.]+$/, "")}.pdf` : `images-${items.length}-pages.pdf`;
      saveBytes(bytes, name, "application/pdf");
      toast("PDF downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Conversion failed", "error");
    } finally {
      setBusy(false);
    }
  }, [items, opts]);

  return (
    <div className="space-y-5">
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
          dragging ? "border-accent bg-accent/5" : "border-border bg-muted/40"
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
          void addImages(e.dataTransfer.files);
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
          </button>{" "}
          — each image becomes one PDF page
        </p>
        <p className="text-xs text-muted-foreground">PNG, JPG, WebP and more · processed locally</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => void addImages(e.target.files)}
        />
      </div>

      {items.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label className="mb-1 block text-xs text-muted-foreground">Page size</Label>
              <Select value={opts.pageSize} onChange={(e) => setOpts({ ...opts, pageSize: e.target.value as ImagesToPdfOptions["pageSize"] })}>
                <option value="fit">Fit to image</option>
                <option value="a4">A4</option>
                <option value="letter">Letter</option>
              </Select>
            </div>
            <div>
              <Label className="mb-1 block text-xs text-muted-foreground">Orientation</Label>
              <Select
                value={opts.orientation}
                disabled={opts.pageSize === "fit"}
                onChange={(e) => setOpts({ ...opts, orientation: e.target.value as ImagesToPdfOptions["orientation"] })}
              >
                <option value="auto">Auto</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </Select>
            </div>
            <div>
              <Label className="mb-1 block text-xs text-muted-foreground">Margin: {opts.marginPt}pt</Label>
              <Slider min={0} max={72} step={2} value={opts.marginPt} onValueChange={(v) => setOpts({ ...opts, marginPt: v })} />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {items.length} page{items.length === 1 ? "" : "s"} in order
            </p>
            <Button type="button" onClick={convert} loading={busy}>
              {!busy && <FileText className="h-4 w-4" />}
              Convert to PDF
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {items.map((item, idx) => (
              <div key={item.id} className="glass-card overflow-hidden rounded-lg border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.previewUrl} alt={item.file.name} className="aspect-[3/4] w-full object-cover" />
                <div className="flex items-center justify-between border-t border-border p-1">
                  <button
                    type="button"
                    onClick={() => moveItem(item.id, -1)}
                    disabled={idx === 0}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted disabled:opacity-30"
                    aria-label="Move earlier"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(item.id, 1)}
                    disabled={idx === items.length - 1}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted disabled:opacity-30"
                    aria-label="Move later"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                    aria-label="Remove"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {busy && (
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Building PDF…
        </p>
      )}
    </div>
  );
}
