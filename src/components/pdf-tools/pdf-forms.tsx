"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckSquare,
  Loader2,
  PenLine,
  Save,
  Trash2,
  Type,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import { readPdfBytes, saveBytes, fileNameNoExt } from "@/lib/pdf-tools-engine";
import {
  buildFillablePdf,
  buildFilledPdf,
  cssToRect,
  defaultFieldSize,
  importExistingFields,
  rectToCss,
  renderFormPages,
  type FieldValues,
  type FormField,
  type FormFieldKind,
  type RenderedFormPage,
} from "@/lib/pdf-forms-engine";

const KIND_LABELS: Record<FormFieldKind, string> = {
  text: "Text",
  textarea: "Paragraph",
  checkbox: "Checkbox",
  radio: "Radio",
  dropdown: "Dropdown",
  signature: "Signature",
};

const TOOLS: FormFieldKind[] = ["text", "textarea", "checkbox", "radio", "dropdown", "signature"];

let fieldCounter = 0;

function sanitizeText(value: string) {
  return value.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "");
}

export function PdfForms() {
  const [fileName, setFileName] = useState<string>("");
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState<RenderedFormPage[]>([]);
  const [fields, setFields] = useState<FormField[]>([]);
  const [values, setValues] = useState<FieldValues>({});
  const [mode, setMode] = useState<"design" | "fill">("design");
  const [activeTool, setActiveTool] = useState<FormFieldKind | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const pagesRef = useRef<RenderedFormPage[]>(pages);
  pagesRef.current = pages;
  const dragRef = useRef<{
    fieldId: string;
    pageIndex: number;
    startCssPdf: { x: number; y: number };
    startRect: { x: number; y: number };
  } | null>(null);

  const loadFile = useCallback(async (file: File) => {
    setBusy("parse");
    try {
      const data = await readPdfBytes(file);
      const rendered = await renderFormPages(data, 720);
      const imported = await importExistingFields(data);
      setBytes(data);
      setPages(rendered);
      setFields(imported.fields);
      setValues(imported.initialValues);
      setFileName(file.name);
      setMode("design");
      setActiveTool(null);
      setSelectedId(null);
      toast(
        imported.fields.length === 0
          ? "PDF loaded — click a tool to add fields"
          : `Loaded ${imported.fields.length} existing field${imported.fields.length === 1 ? "" : "s"}`,
        "success"
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to read PDF", "error");
    } finally {
      setBusy(null);
    }
  }, []);

  const reset = useCallback(() => {
    setBytes(null);
    setPages([]);
    setFields([]);
    setValues({});
    setMode("design");
    setActiveTool(null);
    setSelectedId(null);
    setFileName("");
  }, []);

  const addField = useCallback(
    (pageIndex: number, clientX: number, clientY: number) => {
      if (!activeTool || !pages[pageIndex]) return;
      const page = pages[pageIndex];
      const container = containerRefs.current[pageIndex];
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const cssX = clientX - rect.left;
      const cssY = clientY - rect.top;
      const size = defaultFieldSize(activeTool);
      const [tlx, tly] = page.viewport.convertToPdfPoint(cssX, cssY);
      const [brx, bry] = page.viewport.convertToPdfPoint(cssX + size.width, cssY + size.height);
      const kind = activeTool;
      let name = `${kind}-${++fieldCounter}`;
      if (kind === "radio") {
        const groupCount = fields.filter((f) => f.kind === "radio" && f.name === name).length;
        setFields((prev) => {
          const letter = String.fromCharCode(65 + prev.filter((f) => f.kind === "radio" && f.name === name).length);
          return [
            ...prev,
            {
              id: `field-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              kind,
              name,
              page: pageIndex + 1,
              rect: { x: tlx, y: tly, width: brx - tlx, height: Math.abs(bry - tly) },
              options: [],
              radioValue: letter,
              required: false,
              imported: false,
            },
          ];
        });
        return;
      }
      setFields((prev) => [
        ...prev,
        {
          id: `field-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind,
          name,
          page: pageIndex + 1,
          rect: { x: tlx, y: tly, width: brx - tlx, height: Math.abs(bry - tly) },
          options: kind === "dropdown" ? ["Option 1"] : [],
          required: false,
          imported: false,
        },
      ]);
    },
    [activeTool, fields, pages]
  );

  const updateField = useCallback(
    (id: string, patch: Partial<FormField>) => {
      setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
    },
    []
  );

  const removeField = useCallback(
    (id: string) => {
      setFields((prev) => prev.filter((f) => f.id !== id));
      setSelectedId((prev) => (prev === id ? null : prev));
    },
    []
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const page = pagesRef.current[drag.pageIndex];
      if (!page) return;
      const container = containerRefs.current[drag.pageIndex];
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const [curPdfX, curPdfY] = page.viewport.convertToPdfPoint(
        e.clientX - rect.left,
        e.clientY - rect.top
      );
      const x = drag.startRect.x + (curPdfX - drag.startCssPdf.x);
      const y = drag.startRect.y + (curPdfY - drag.startCssPdf.y);
      setFields((prev) =>
        prev.map((f) => (f.id === drag.fieldId ? { ...f, rect: { ...f.rect, x, y } } : f))
      );
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startDrag = useCallback(
    (field: FormField, e: React.PointerEvent) => {
      e.stopPropagation();
      const container = containerRefs.current[field.page - 1];
      const page = pages[field.page - 1];
      if (!container || !page) return;
      const rect = container.getBoundingClientRect();
      const [startCssPdfX, startCssPdfY] = page.viewport.convertToPdfPoint(
        e.clientX - rect.left,
        e.clientY - rect.top
      );
      dragRef.current = {
        fieldId: field.id,
        pageIndex: field.page - 1,
        startCssPdf: { x: startCssPdfX, y: startCssPdfY },
        startRect: { x: field.rect.x, y: field.rect.y },
      };
    },
    [pages]
  );

  const valueOf = useCallback(
    (id: string): FieldValues[string] => values[id],
    [values]
  );

  const setValue = useCallback(
    (id: string, value: FieldValues[string]) => {
      setValues((prev) => ({ ...prev, [id]: value }));
      if (mode === "design") setMode("fill");
    },
    [mode]
  );

  const downloadInteractive = useCallback(async () => {
    if (!bytes) return;
    setBusy("build");
    try {
      const out = await buildFilledPdf(bytes, fields, values, { flatten: false });
      saveBytes(out, `${fileNameNoExt(fileName)}-filled.pdf`, "application/pdf");
      toast("Filled interactive PDF downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Export failed", "error");
    } finally {
      setBusy(null);
    }
  }, [bytes, fields, values, fileName]);

  const downloadFillable = useCallback(async () => {
    if (!bytes) return;
    setBusy("build");
    try {
      const out = await buildFillablePdf(bytes, fields);
      saveBytes(out, `${fileNameNoExt(fileName)}-fillable.pdf`, "application/pdf");
      toast("Fillable PDF downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Export failed", "error");
    } finally {
      setBusy(null);
    }
  }, [bytes, fields, fileName]);

  const downloadFlattened = useCallback(async () => {
    if (!bytes) return;
    const missing: string[] = [];
    for (const field of fields.filter((f) => f.required)) {
      const v = values[field.id];
      const empty =
        field.kind === "checkbox" || field.kind === "radio"
          ? v !== true
          : typeof v !== "string" || !v.trim();
      if (empty) missing.push(field.name);
    }
    if (missing.length > 0) {
      toast(`Fill required fields first: ${missing.slice(0, 3).join(", ")}${missing.length > 3 ? "…" : ""}`, "error");
      return;
    }
    setBusy("build");
    try {
      const out = await buildFilledPdf(bytes, fields, values, { flatten: true });
      saveBytes(out, `${fileNameNoExt(fileName)}-filled.pdf`, "application/pdf");
      toast("Flattened PDF downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Export failed", "error");
    } finally {
      setBusy(null);
    }
  }, [bytes, fields, values, fileName]);

  const missingRequired = useCallback((): string[] => {
    const missing: string[] = [];
    for (const field of fields.filter((f) => f.required)) {
      const v = values[field.id];
      const empty =
        field.kind === "checkbox" || field.kind === "radio"
          ? v !== true
          : typeof v !== "string" || !v.trim();
      if (empty) missing.push(field.name);
    }
    return missing;
  }, [fields, values]);

  const selected = selectedId ? fields.find((f) => f.id === selectedId) ?? null : null;

  if (busy === "parse") {
    return (
      <div className="glass-card flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl p-8 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Reading PDF… (processed locally in your browser)</p>
      </div>
    );
  }

  if (!bytes || pages.length === 0) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/40 px-4 py-10 text-center transition-colors"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = Array.from(e.dataTransfer.files).find(
            (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name)
          );
          if (file) void loadFile(file);
        }}
      >
        <Upload className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          Drop a PDF here or{" "}
          <button
            type="button"
            className="font-medium text-foreground underline underline-offset-2"
            onClick={() => inputRef.current?.click()}
          >
            browse
          </button>{" "}
          — then fill it in-browser or make it fillable
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void loadFile(file);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <p className="truncate text-sm font-medium text-foreground">{fileName}</p>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {pages.length} page{pages.length === 1 ? "" : "s"} · {fields.length} field{fields.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setMode("design")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  mode === "design" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                )}
              >
                Design
              </button>
              <button
                type="button"
                onClick={() => setMode("fill")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  mode === "fill" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                )}
              >
                Fill
              </button>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={reset}>
              <X className="h-4 w-4" />
              New file
            </Button>
          </div>
        </div>

        {mode === "design" && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
            <button
              type="button"
              onClick={() => setActiveTool(null)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                activeTool === null
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              <Loader2 className="h-3.5 w-3.5" />
              Select / move
            </button>
            {TOOLS.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setActiveTool((prev) => (prev === kind ? null : kind))}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  activeTool === kind
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {kind === "text" || kind === "textarea" ? (
                  <Type className="h-3.5 w-3.5" />
                ) : kind === "checkbox" || kind === "radio" ? (
                  <CheckSquare className="h-3.5 w-3.5" />
                ) : (
                  <PenLine className="h-3.5 w-3.5" />
                )}
                {KIND_LABELS[kind]}
              </button>
            ))}
            <span className="ml-auto text-xs text-muted-foreground">
              {activeTool ? `Click a page to place a ${KIND_LABELS[activeTool].toLowerCase()} field` : "Click a field to edit it, drag to move"}
            </span>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          {pages.map((page, pageIdx) => {
            const pageFields = fields.filter((f) => f.page === pageIdx + 1);
            return (
              <div
                key={page.index}
                ref={(el) => {
                  containerRefs.current[pageIdx] = el;
                }}
                className={cn(
                  "relative mx-auto overflow-hidden rounded-xl border border-border bg-white shadow-sm",
                  activeTool && "cursor-crosshair"
                )}
                style={{ width: page.cssWidth, height: page.cssHeight }}
                onPointerDown={(e) => {
                  if (activeTool) addField(pageIdx, e.clientX, e.clientY);
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={page.imgUrl}
                  alt={`Page ${page.index}`}
                  className="pointer-events-none block"
                  style={{ width: page.cssWidth, height: page.cssHeight }}
                  draggable={false}
                />
                <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-black/70 px-2 py-0.5 text-xs font-medium text-white">
                  {page.index}
                </span>
                {pageFields.map((field) => {
                  const css = rectToCss(page.viewport, field.rect);
                  return (
                    <FieldOverlay
                      key={field.id}
                      field={field}
                      css={css}
                      design={mode === "design"}
                      selected={selectedId === field.id}
                      value={valueOf(field.id)}
                      onSelect={() => {
                        if (mode === "design") {
                          setActiveTool(null);
                          setSelectedId(field.id);
                        }
                      }}
                      onStartDrag={(e) => startDrag(field, e)}
                      onValue={(v) => setValue(field.id, v)}
                    />
                  );
                })}
                {missingRequired().length > 0 && mode === "fill" && (
                  <span className="pointer-events-none absolute right-1.5 top-1.5 rounded-full bg-destructive/90 px-2 py-0.5 text-xs font-medium text-white">
                    {missingRequired().length} required missing
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="space-y-4">
          {mode === "design" ? (
            <>
              <div className="glass-card rounded-2xl p-4">
                <h3 className="mb-3 text-sm font-semibold text-foreground">Actions</h3>
                <Button type="button" className="w-full" onClick={downloadFillable} loading={busy === "build"}>
                  <Save className="h-4 w-4" />
                  Download fillable PDF
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-2 w-full"
                  onClick={() => setMode("fill")}
                  disabled={fields.length === 0}
                >
                  Continue to fill →
                </Button>
                <p className="mt-3 text-xs text-muted-foreground">
                  Creates a real AcroForm: text, checkbox, radio, dropdown and signature fields you can
                  fill in any PDF reader.
                </p>
              </div>
              {selected ? (
                <div className="glass-card rounded-2xl p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground">Field settings</h3>
                    <button
                      type="button"
                      onClick={() => removeField(selected.id)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                      aria-label="Delete field"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <Label htmlFor="field-name">Field name</Label>
                      <Input
                        id="field-name"
                        value={selected.name}
                        onChange={(e) => updateField(selected.id, { name: e.target.value })}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label htmlFor="field-w">Width</Label>
                        <Input
                          id="field-w"
                          type="number"
                          value={Math.round(cssToRect(pages[selected.page - 1]?.viewport, {
                            x: 0,
                            y: 0,
                            width: selected.rect.width * (pages[selected.page - 1]?.viewport.scale ?? 1),
                            height: selected.rect.height,
                          }).width)}
                          onChange={(e) => {
                            const scale = pages[selected.page - 1]?.viewport.scale ?? 1;
                            const w = Math.max(8, Number(e.target.value) || 0) / scale;
                            updateField(selected.id, { rect: { ...selected.rect, width: w } });
                          }}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="field-h">Height</Label>
                        <Input
                          id="field-h"
                          type="number"
                          value={Math.round(selected.rect.height * (pages[selected.page - 1]?.viewport.scale ?? 1))}
                          onChange={(e) => {
                            const scale = pages[selected.page - 1]?.viewport.scale ?? 1;
                            const h = Math.max(8, Number(e.target.value) || 0) / scale;
                            updateField(selected.id, { rect: { ...selected.rect, height: h } });
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="field-required">Required</Label>
                      <Switch
                        id="field-required"
                        checked={selected.required}
                        onCheckedChange={(v) => updateField(selected.id, { required: v })}
                      />
                    </div>
                    {(selected.kind === "text" || selected.kind === "textarea") && (
                      <div className="space-y-1">
                        <Label htmlFor="field-maxlen">Max length</Label>
                        <Input
                          id="field-maxlen"
                          type="number"
                          value={selected.maxLength ?? ""}
                          onChange={(e) =>
                            updateField(selected.id, {
                              maxLength: e.target.value ? Number(e.target.value) : undefined,
                            })
                          }
                        />
                      </div>
                    )}
                    {selected.kind === "dropdown" && (
                      <div className="space-y-1">
                        <Label htmlFor="field-options">Options (one per line)</Label>
                        <Textarea
                          id="field-options"
                          rows={4}
                          value={selected.options.join("\n")}
                          onChange={(e) =>
                            updateField(selected.id, {
                              options: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                            })
                          }
                        />
                      </div>
                    )}
                    {selected.kind === "radio" && (
                      <div className="space-y-1">
                        <Label htmlFor="field-radio-value">Radio value</Label>
                        <Input
                          id="field-radio-value"
                          value={selected.radioValue ?? ""}
                          onChange={(e) => updateField(selected.id, { radioValue: e.target.value })}
                        />
                        <p className="text-xs text-muted-foreground">
                          Radios sharing a field name belong to one group — choosing one clears the others.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="glass-card rounded-2xl p-4">
                  <p className="text-sm text-muted-foreground">
                    Select a field on the page to edit its name, size, required flag, dropdown options or radio value.
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="glass-card rounded-2xl p-4">
              <h3 className="mb-3 text-sm font-semibold text-foreground">Fill & mail</h3>
              <Button type="button" className="w-full" onClick={downloadFlattened} loading={busy === "build"}>
                <Save className="h-4 w-4" />
                Download filled PDF (flattened)
              </Button>
              <Button
                type="button"
                variant="outline"
                className="mt-2 w-full"
                onClick={downloadInteractive}
                loading={busy === "build"}
              >
                Download filled PDF (interactive)
              </Button>
              <p className="mt-3 text-xs text-muted-foreground">
                Flattened burns your answers in as static text; interactive keeps the fields editable in
                any PDF reader. Signature fields are stamped as text.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface FieldOverlayProps {
  field: FormField;
  css: { x: number; y: number; width: number; height: number };
  design: boolean;
  selected: boolean;
  value: FieldValues[string];
  onSelect: () => void;
  onStartDrag: (e: React.PointerEvent) => void;
  onValue: (v: FieldValues[string]) => void;
}

function FieldOverlay({ field, css, design, selected, value, onSelect, onStartDrag, onValue }: FieldOverlayProps) {
  if (design) {
    return (
      <div
        role="button"
        tabIndex={0}
        className={cn(
          "absolute cursor-move overflow-hidden rounded border text-left leading-tight outline-none",
          selected ? "border-accent bg-accent/15 ring-2 ring-accent/40" : "border-accent/60 bg-accent/10",
          field.required && "border-orange-400"
        )}
        style={{
          left: css.x,
          top: css.y,
          width: css.width,
          height: css.height,
          minWidth: 14,
          minHeight: 14,
        }}
        onPointerDown={(e) => {
          onSelect();
          onStartDrag(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect();
          }
          if (e.key === "Delete" || e.key === "Backspace") {
            // handled by property panel
          }
        }}
      >
        <span
          className={cn(
            "pointer-events-none absolute left-0 top-0 truncate px-1 text-[10px] font-medium",
            selected ? "text-accent" : "text-accent"
          )}
        >
          {KIND_LABELS[field.kind]}
          {field.required ? " *" : ""}
        </span>
      </div>
    );
  }

  const inputProps = {
    className: cn(
      "absolute w-full text-xs",
      "border border-border bg-transparent",
      field.required && "outline outline-2 outline-offset-1 outline-orange-400/60"
    ),
    style: {
      left: css.x,
      top: css.y,
      width: css.width,
      height: css.height,
      minWidth: css.width,
      minHeight: css.height,
    } as React.CSSProperties,
  };

  switch (field.kind) {
    case "checkbox": {
      const checked = value === true;
      return (
        <button
          type="button"
          onClick={() => onValue(!checked)}
          style={{ ...inputProps.style, minWidth: 20, minHeight: 20 }}
          className={cn(
            "absolute flex items-center justify-center rounded border border-border",
            inputProps.className,
            checked ? "bg-accent text-accent-foreground" : "bg-transparent"
          )}
          aria-label={field.name}
        >
          {checked ? "✓" : ""}
        </button>
      );
    }
    case "radio": {
      const checked = value === true;
      return (
        <button
          type="button"
          onClick={() => onValue(!checked)}
          style={{ ...inputProps.style, minWidth: 20, minHeight: 20 }}
          className={cn(
            "absolute flex items-center justify-center rounded-full border border-border",
            inputProps.className,
            checked ? "bg-accent text-accent-foreground" : "bg-transparent"
          )}
          aria-label={field.name}
        >
          {checked ? "●" : ""}
        </button>
      );
    }
    case "dropdown": {
      return (
        <select
          {...inputProps}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onValue(e.target.value)}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <option value="">Choose…</option>
          {field.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    }
    case "signature": {
      return (
        <input
          {...inputProps}
          type="text"
          value={typeof value === "string" ? value : ""}
          placeholder="Type your signature"
          onChange={(e) => onValue(e.target.value)}
          className={cn(inputProps.className, "italic text-foreground/80 placeholder:text-muted-foreground")}
          style={{ ...inputProps.style, borderStyle: "dashed" }}
        />
      );
    }
    default:
      return (
        <input
          {...inputProps}
          type="text"
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onValue(e.target.value)}
          maxLength={field.maxLength}
          onPointerDown={(e) => e.stopPropagation()}
        />
      );
  }
}