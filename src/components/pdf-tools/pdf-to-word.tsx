"use client";
import "./pdf-tools.css";

import { useCallback, useRef, useState } from "react";
import { FileDown, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import { fileNameNoExt, readPdfBytes } from "@/lib/pdf-tools-engine";
import { pdfToDocxBytes, saveDocx } from "@/lib/pdf-convert-engine";

export function PdfToWord() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ page: number; total: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const addFile = useCallback((fileList: FileList | File[] | null) => {
    if (!fileList) return;
    const picked = Array.from(fileList).find(
      (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name)
    );
    if (!picked) {
      toast("Only PDF files are supported", "error");
      return;
    }
    setFile(picked);
  }, []);

  const convert = useCallback(async () => {
    if (!file) return;
    setBusy(true);
    try {
      const bytes = await readPdfBytes(file);
      const blob = await pdfToDocxBytes(bytes, (page, total) => setProgress({ page, total }));
      saveDocx(blob, `${fileNameNoExt(file.name)}.docx`);
      toast("Word document downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Conversion failed", "error");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }, [file]);

  return (
    <div className="space-y-5 pdf-tools-root">
      <div className="pdf-tools-panel border border-border p-4">
        <p className="text-sm font-medium text-foreground">How this works</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Text, reading order, headings, font sizes and page breaks are extracted into an editable .docx —
          entirely in your browser. Scanned PDFs (images of text) have no extractable text; use PDF to Images for those.
        </p>
      </div>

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
          addFile(e.dataTransfer.files);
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
          to convert it to Word
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => addFile(e.target.files)}
        />
      </div>

      {file && (
        <div className="pdf-tools-panel flex items-center justify-between gap-3 rounded-xl p-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
            <p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
          </div>
          <Button type="button" onClick={convert} loading={busy}>
            {!busy && <FileDown className="h-4 w-4" />}
            {busy && progress ? `Reading page ${progress.page}/${progress.total}…` : busy ? "Extracting…" : "Convert to Word"}
          </Button>
        </div>
      )}

      {busy && !progress && (
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Building document…
        </p>
      )}
    </div>
  );
}
