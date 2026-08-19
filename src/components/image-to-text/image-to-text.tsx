"use client";

import { useCallback, useRef, useState } from "react";
import {
  Copy,
  Download,
  FileText,
  ImagePlus,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import {
  downloadText,
  LANGUAGES,
  ocrImage,
  type LanguageCode,
  type OcrResult,
} from "@/lib/ocr-engine";

const MAX_FILE_SIZE = 15 * 1024 * 1024;

export function ImageToText() {
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [lang, setLang] = useState<LanguageCode>("eng");
  const [result, setResult] = useState<OcrResult | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ pct: number; status: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const clearAll = useCallback(() => {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    setFile(null);
    setFileUrl(null);
    setResult(null);
  }, [fileUrl]);

  const handleFiles = useCallback((files: FileList | File[] | null) => {
    if (!files) return;
    const f = Array.from(files).find((fl) => fl.type.startsWith("image/"));
    if (!f) {
      toast("Please select an image file", "error");
      return;
    }
    if (f.size > MAX_FILE_SIZE) {
      toast("File too large (max 15MB)", "error");
      return;
    }
    clearAll();
    setFile(f);
    setFileUrl(URL.createObjectURL(f));
    toast("Image loaded", "success");
  }, [clearAll]);

  const runOcr = useCallback(async () => {
    if (!file) {
      toast("Add an image first", "info");
      return;
    }
    setBusy("ocr");
    setProgress({ pct: 0, status: "loading" });
    try {
      const res = await ocrImage(file, lang, (pct, status) => {
        setProgress({ pct, status });
      });
      setResult(res);
      toast("OCR complete", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "OCR failed", "error");
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [file, lang]);

  const copyText = useCallback(() => {
    if (!result?.text) return;
    navigator.clipboard.writeText(result.text);
    toast("Text copied", "success");
  }, [result]);

  const downloadTxt = useCallback(() => {
    if (!result?.text) return;
    const name = file?.name.replace(/\.[^.]+$/, "") || "ocr-result";
    downloadText(result.text, `${name}.txt`);
    toast("Downloaded .txt", "success");
  }, [result, file]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr]">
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
            <Label htmlFor="ocr-lang">Language</Label>
            <Select id="ocr-lang" value={lang} onChange={(e) => setLang(e.target.value as LanguageCode)}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.code})
                </option>
              ))}
            </Select>
            <p className="text-xs text-muted-foreground">
              Multiple languages: comma-separated codes (e.g., eng,deu). First run downloads
              language data (~5–15MB per language).
            </p>
          </div>

          <Button
            type="button"
            className="w-full"
            onClick={runOcr}
            loading={busy === "ocr"}
            disabled={!file}
          >
            <FileText className="h-4 w-4" />
            {busy === "ocr" ? "Recognizing…" : "Extract Text"}
          </Button>

          {progress && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{progress.status}</span>
                <span>{progress.pct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-200"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {result ? (
          <>
            <div className="glass-card rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <h3 className="text-lg font-semibold text-foreground">Extracted Text</h3>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={copyText}>
                    <Copy className="h-4 w-4" />
                    Copy
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={downloadTxt}>
                    <Download className="h-4 w-4" />
                    .txt
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={clearAll}>
                    <RotateCcw className="h-4 w-4" />
                    New image
                  </Button>
                </div>
              </div>
              <div className="glass-card rounded-xl p-4 max-h-[400px] overflow-y-auto">
                <pre className="whitespace-pre-wrap text-sm text-foreground">{result.text || "(no text found)"}</pre>
              </div>
              <p className="text-xs text-muted-foreground mt-2 text-center">
                Confidence: {result.confidence}% · {result.words.length} words · {result.lines.length} lines
              </p>
            </div>
            <p className="text-center text-xs text-muted-foreground">
              OCR runs entirely in your browser using Tesseract.js (Apache 2.0). Images never leave your device.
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
              Select language above and click Extract Text.
            </p>
          </div>
        ) : (
          <div className="glass-card flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-2xl p-8 text-center">
            <ImagePlus className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Add an image to extract text. Supports 12+ languages. Runs locally with Tesseract.js.
            </p>
          </div>
        )}

        {busy === "ocr" && (
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Running OCR… (first run downloads language data, subsequent runs are faster)
          </p>
        )}
      </div>
    </div>
  );
}

function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return <label className="text-sm font-medium text-foreground" htmlFor={htmlFor}>{children}</label>;
}