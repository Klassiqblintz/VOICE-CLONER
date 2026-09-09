"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  FileText,
  Loader2,
  Merge,
  RotateCw,
  Save,
  Scissors,
  Split,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import {
  buildPdf,
  fileNameNoExt,
  getPageCount,
  mergePdfs,
  readPdfBytes,
  saveBytes,
  splitPdfs,
  type DocInput,
  type PageOp,
} from "@/lib/pdf-tools-engine";
import { PdfToImages } from "@/components/pdf-tools/pdf-to-images";
import { ImagesToPdf } from "@/components/pdf-tools/images-to-pdf";
import { PdfToWord } from "@/components/pdf-tools/pdf-to-word";
import { PdfForms } from "@/components/pdf-tools/pdf-forms";

type ToolTab = "merge" | "pdf-images" | "images-pdf" | "pdf-word" | "forms";

const TABS: { id: ToolTab; label: string }[] = [
  { id: "merge", label: "Merge & Split" },
  { id: "pdf-images", label: "PDF to Images" },
  { id: "images-pdf", label: "Images to PDF" },
  { id: "pdf-word", label: "PDF to Word" },
  { id: "forms", label: "Fillable Form" },
];

export function PdfTools() {
  const [tab, setTab] = useState<ToolTab>("merge");

  return (
    <div className="space-y-6">
      <div className="glass-card flex flex-wrap gap-1 rounded-xl p-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              tab === t.id
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "merge" && <MergeSplit />}
      {tab === "pdf-images" && <PdfToImages />}
      {tab === "images-pdf" && <ImagesToPdf />}
      {tab === "pdf-word" && <PdfToWord />}
      {tab === "forms" && <PdfForms />}
    </div>
  );
}

interface Doc {
  id: number;
  file: File;
  bytes: Uint8Array;
  pageCount: number;
  rotateAll: number;
  thumbUrl: string | null;
}

interface PageItem {
  index: number;
  rotate: number;
  selected: boolean;
  thumbUrl: string;
}

let docCounter = 0;

const workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

async function renderPageThumbs(bytes: Uint8Array, width = 176): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
  const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  try {
    const thumbs: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not supported");
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      thumbs.push(canvas.toDataURL("image/jpeg", 0.85));
    }
    return thumbs;
  } finally {
    await loadingTask.destroy();
  }
}

function MergeSplit() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const activeDoc = docs.find((d) => d.id === activeId) ?? null;

  const addPdfs = useCallback(async (fileList: FileList | File[] | null) => {
    if (!fileList) return;
    const files = Array.from(fileList).filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
    if (files.length === 0) {
      toast("Only PDF files are supported", "error");
      return;
    }
    setBusy("load");
    try {
      for (const file of files) {
        const bytes = await readPdfBytes(file);
        const pageCount = await getPageCount(bytes);
        const thumbs = await renderPageThumbs(bytes, 96);
        const newDocs: Doc[] = [
          {
            id: ++docCounter,
            file,
            bytes,
            pageCount,
            rotateAll: 0,
            thumbUrl: thumbs[0] ?? null,
          },
        ];
        setDocs((prev) => [...prev, ...newDocs]);
      }
      toast(`Added ${files.length} PDF${files.length === 1 ? "" : "s"}`, "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to read PDF", "error");
    } finally {
      setBusy(null);
    }
  }, []);

  const openDoc = useCallback(async (id: number) => {
    const doc = docs.find((d) => d.id === id);
    if (!doc) return;
    setBusy("load");
    try {
      const thumbs = await renderPageThumbs(doc.bytes);
      setPages(
        thumbs.map((t, i) => ({ index: i + 1, rotate: 0, selected: true, thumbUrl: t }))
      );
      setActiveId(id);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to open PDF", "error");
    } finally {
      setBusy(null);
    }
  }, [docs]);

  const closeSplit = useCallback(() => {
    setActiveId(null);
    setPages([]);
  }, []);

  const removeDoc = useCallback((id: number) => {
    setDocs((prev) => prev.filter((d) => d.id !== id));
    if (activeId === id) closeSplit();
  }, [activeId, closeSplit]);

  const moveDoc = useCallback((id: number, dir: -1 | 1) => {
    setDocs((prev) => {
      const idx = prev.findIndex((d) => d.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }, []);

  const rotateDoc = useCallback((id: number) => {
    setDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, rotateAll: (d.rotateAll + 90) % 360 } : d))
    );
  }, []);

  const mergeAll = useCallback(async () => {
    if (docs.length === 0) return;
    setBusy("merge");
    try {
      const inputs: DocInput[] = docs.map((d) => ({ bytes: d.bytes, rotateAll: d.rotateAll }));
      const bytes = await mergePdfs(inputs);
      saveBytes(bytes, "merged.pdf", "application/pdf");
      toast("Merged PDF downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Merge failed", "error");
    } finally {
      setBusy(null);
    }
  }, [docs]);

  const toggleSelect = useCallback((index: number) => {
    setPages((prev) =>
      prev.map((p) => (p.index === index ? { ...p, selected: !p.selected } : p))
    );
  }, []);

  const toggleSelectAll = useCallback(() => {
    setPages((prev) => {
      const allSelected = prev.every((p) => p.selected);
      return prev.map((p) => ({ ...p, selected: !allSelected }));
    });
  }, []);

  const rotatePage = useCallback((index: number) => {
    setPages((prev) =>
      prev.map((p) => (p.index === index ? { ...p, rotate: (p.rotate + 90) % 360 } : p))
    );
  }, []);

  const movePage = useCallback((index: number, dir: -1 | 1) => {
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.index === index);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }, []);

  const opsFromPages = useCallback((list: PageItem[]): PageOp[] => {
    return list.map((p) => ({ pageIndex: p.index, rotate: p.rotate }));
  }, []);

  const saveAll = useCallback(async () => {
    if (!activeDoc) return;
    setBusy("build");
    try {
      const bytes = await buildPdf(activeDoc.bytes, opsFromPages(pages));
      saveBytes(bytes, `${fileNameNoExt(activeDoc.file.name)}-edited.pdf`, "application/pdf");
      toast("Edited PDF downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Export failed", "error");
    } finally {
      setBusy(null);
    }
  }, [activeDoc, pages, opsFromPages]);

  const extractSelected = useCallback(async () => {
    if (!activeDoc) return;
    const ops = opsFromPages(pages.filter((p) => p.selected));
    if (ops.length === 0) {
      toast("Select at least one page", "info");
      return;
    }
    setBusy("build");
    try {
      const bytes = await buildPdf(activeDoc.bytes, ops);
      saveBytes(bytes, `${fileNameNoExt(activeDoc.file.name)}-extracted.pdf`, "application/pdf");
      toast("Extracted PDF downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Extract failed", "error");
    } finally {
      setBusy(null);
    }
  }, [activeDoc, pages, opsFromPages]);

  const splitSelected = useCallback(async () => {
    if (!activeDoc) return;
    const ops = opsFromPages(pages.filter((p) => p.selected));
    if (ops.length === 0) {
      toast("Select at least one page", "info");
      return;
    }
    setBusy("split");
    try {
      const results = await splitPdfs(activeDoc.bytes, ops);
      for (const r of results) {
        saveBytes(r.bytes, `${fileNameNoExt(activeDoc.file.name)}-${r.name}`, "application/pdf");
        await new Promise((res) => setTimeout(res, 250));
      }
      toast(`Split ${results.length} page${results.length === 1 ? "" : "s"}`, "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Split failed", "error");
    } finally {
      setBusy(null);
    }
  }, [activeDoc, pages, opsFromPages]);

  useEffect(() => {
    return () => {
      docs.forEach((d) => d.thumbUrl && URL.revokeObjectURL(d.thumbUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showSplit = activeDoc !== null;

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-2xl p-5">
        <div
          className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/40 px-4 py-8 text-center transition-colors"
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
            addPdfs(e.dataTransfer.files);
          }}
        >
          <Upload className={cn("h-8 w-8", dragging ? "text-accent" : "text-muted-foreground")} />
          <p className="text-sm text-muted-foreground">
            Drop PDFs here or{" "}
            <button
              type="button"
              className="font-medium text-foreground underline underline-offset-2"
              onClick={() => inputRef.current?.click()}
            >
              browse
            </button>{" "}
            — merge, split, rotate, reorder
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="hidden"
            onChange={(e) => addPdfs(e.target.files)}
          />
        </div>
      </div>

      {showSplit ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeSplit}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="h-4 w-4" />
                Back to merge
              </button>
              <span className="text-sm font-medium text-foreground">
                {activeDoc.file.name}
              </span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                {pages.length} page{pages.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={toggleSelectAll}>
                <CheckSquare className="h-4 w-4" />
                Select all
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={saveAll} loading={busy === "build"}>
                <Save className="h-4 w-4" />
                Save (order/rotation)
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={extractSelected} loading={busy === "build"}>
                <Scissors className="h-4 w-4" />
                Extract selected
              </Button>
              <Button type="button" size="sm" onClick={splitSelected} loading={busy === "split"}>
                <Split className="h-4 w-4" />
                Split selected
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {pages.map((p) => (
              <div
                key={p.index}
                className={cn(
                  "glass-card relative overflow-hidden rounded-xl border-2 transition-colors",
                  p.selected ? "border-accent" : "border-border"
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleSelect(p.index)}
                  className="group relative block w-full"
                  aria-label={`Select page ${p.index}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.thumbUrl}
                    alt={`Page ${p.index}`}
                    className="aspect-[3/4] w-full object-cover"
                    style={{ transform: `rotate(${p.rotate}deg)` }}
                  />
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-black/70 px-2 py-0.5 text-xs font-medium text-white">
                    {p.index}
                  </span>
                  <span
                    className={cn(
                      "absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border text-xs",
                      p.selected
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-border bg-card text-transparent"
                    )}
                  >
                    ✓
                  </span>
                </button>
                <div className="flex items-center justify-between gap-1 border-t border-border p-1">
                  <button
                    type="button"
                    onClick={() => movePage(p.index, -1)}
                    disabled={p.index === pages[0]?.index}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30"
                    aria-label="Move page up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rotatePage(p.index)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted"
                    aria-label="Rotate page"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => movePage(p.index, 1)}
                    disabled={p.index === pages[pages.length - 1]?.index}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30"
                    aria-label="Move page down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Tip: reorder pages with the arrows, rotate with ↻, then Save or Extract.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {docs.length === 0 ? (
            <div className="glass-card flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-2xl p-8 text-center">
              <FileText className="h-10 w-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Add PDFs to merge them, or open one to split, extract, rotate and reorder pages.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {docs.length} PDF{docs.length === 1 ? "" : "s"} in merge order
                </p>
                <Button
                  type="button"
                  onClick={mergeAll}
                  loading={busy === "merge"}
                  disabled={docs.length === 0}
                >
                  <Merge className="h-4 w-4" />
                  Merge all into one PDF
                </Button>
              </div>
              {docs.map((doc, idx) => (
                <div key={doc.id} className="glass-card flex items-center gap-4 rounded-2xl p-3">
                  {doc.thumbUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={doc.thumbUrl}
                      alt={doc.file.name}
                      className="h-16 w-14 shrink-0 rounded-lg border border-border object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-14 shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
                      <FileText className="h-6 w-6 text-muted-foreground" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{doc.file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {doc.pageCount} page{doc.pageCount === 1 ? "" : "s"}
                      {doc.rotateAll !== 0 && ` · rotated ${doc.rotateAll}°`}
                      {idx === 0 && docs.length > 1 && " · first in merge order"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => rotateDoc(doc.id)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted"
                      aria-label="Rotate all pages"
                    >
                      <RotateCw className="h-4 w-4" />
                    </button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openDoc(doc.id)}
                      disabled={busy === "load"}
                    >
                      {busy === "load" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />}
                      Open
                    </Button>
                    <button
                      type="button"
                      onClick={() => moveDoc(doc.id, -1)}
                      disabled={idx === 0}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30"
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveDoc(doc.id, 1)}
                      disabled={idx === docs.length - 1}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeDoc(doc.id)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                      aria-label="Remove"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {busy === "load" && (
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Reading PDF… (files are processed locally in your browser)
        </p>
      )}
    </div>
  );
}