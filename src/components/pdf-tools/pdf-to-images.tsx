"use client";

import { useCallback, useRef, useState } from "react";
import { Download, FileArchive, ImageIcon, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import { fileNameNoExt, readPdfBytes, saveBytes } from "@/lib/pdf-tools-engine";
import {
  downloadImagesZip,
  pdfToImages,
  releaseImageUrls,
  type ConvertedImage,
} from "@/lib/pdf-convert-engine";

export function PdfToImages() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<"png" | "jpeg">("png");
  const [dpi, setDpi] = useState(150);
  const [quality, setQuality] = useState(92);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ page: number; total: number } | null>(null);
  const [results, setResults] = useState<ConvertedImage[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const addFile = useCallback(
    async (fileList: FileList | File[] | null) => {
      if (!fileList) return;
      const picked = Array.from(fileList).find(
        (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name)
      );
      if (!picked) {
        toast("Only PDF files are supported", "error");
        return;
      }
      if (results) releaseImageUrls(results);
      setResults(null);
      setFile(picked);
    },
    [results]
  );

  const convert = useCallback(async () => {
    if (!file) return;
    setBusy("convert");
    try {
      const bytes = await readPdfBytes(file);
      const images = await pdfToImages(bytes, { format, dpi, quality: quality / 100 }, (page, total) =>
        setProgress({ page, total })
      );
      setResults(images);
      toast(`Converted ${images.length} page${images.length === 1 ? "" : "s"} to ${format.toUpperCase()}`, "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Conversion failed", "error");
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [file, format, dpi, quality]);

  const downloadZip = useCallback(async () => {
    if (!results || !file) return;
    setBusy("zip");
    try {
      const base = fileNameNoExt(file.name);
      await downloadImagesZip(results, `${base}-${dpi}dpi.zip`);
      toast("ZIP downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "ZIP failed", "error");
    } finally {
      setBusy(null);
    }
  }, [results, file, dpi]);

  const downloadSingle = useCallback(
    (img: ConvertedImage) => {
      void img.blob.arrayBuffer().then((buf) => saveBytes(new Uint8Array(buf), img.name, img.blob.type));
    },
    []
  );

  const totalSize = results?.reduce((a, r) => a + r.blob.size, 0) ?? 0;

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
          void addFile(e.dataTransfer.files);
        }}
      >
        <Upload className={cn("h-8 w-8", dragging ? "text-accent" : "text-muted-foreground")} />
        <p className="text-sm text-muted-foreground">
          Drop a PDF here or{" "}
          <button
            type="button"
            className="font-medium text-foreground underline underline-offset-2"
            onClick={() => inputRef.current?.click()}
          >
            browse
          </button>{" "}
          — every page becomes an image
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => void addFile(e.target.files)}
        />
      </div>

      {file && (
        <div className="glass-card rounded-xl p-4">
          <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
          <p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label className="mb-1 block text-xs text-muted-foreground">Format</Label>
          <Select value={format} onChange={(e) => setFormat(e.target.value as "png" | "jpeg")}>
            <option value="png">PNG (lossless)</option>
            <option value="jpeg">JPEG (smaller)</option>
          </Select>
        </div>
        <div>
          <Label className="mb-1 block text-xs text-muted-foreground">Resolution</Label>
          <Select value={String(dpi)} onChange={(e) => setDpi(Number(e.target.value))}>
            <option value="96">96 DPI — screen</option>
            <option value="150">150 DPI — balanced</option>
            <option value="220">220 DPI — high</option>
            <option value="300">300 DPI — print quality</option>
          </Select>
        </div>
        {format === "jpeg" && (
          <div>
            <Label className="mb-1 block text-xs text-muted-foreground">JPEG quality: {quality}%</Label>
            <Slider min={40} max={100} step={2} value={quality} onValueChange={setQuality} />
          </div>
        )}
      </div>

      <Button type="button" onClick={convert} disabled={!file || busy !== null}>
        {busy === "convert" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
        {busy === "convert" && progress
          ? `Converting page ${progress.page}/${progress.total}…`
          : busy === "convert"
            ? "Converting…"
            : "Convert to images"}
      </Button>

      {busy !== "convert" && busy !== null && (
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Zipping images…
        </p>
      )}

      {results && results.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {results.length} image{results.length === 1 ? "" : "s"} · {(totalSize / 1024 / 1024).toFixed(2)} MB total
            </p>
            <Button type="button" onClick={downloadZip} loading={busy === "zip"}>
              <FileArchive className="h-4 w-4" />
              Download all as ZIP
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {results.map((img) => (
              <div key={img.name} className="glass-card group relative overflow-hidden rounded-lg border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.previewUrl} alt={img.name} className="aspect-[3/4] w-full object-contain bg-white" />
                <button
                  type="button"
                  onClick={() => downloadSingle(img)}
                  className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/70 py-1.5 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <Download className="h-3 w-3" />
                  Save
                </button>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Hover an image and click Save to download it individually.
          </p>
        </div>
      )}
    </div>
  );
}
