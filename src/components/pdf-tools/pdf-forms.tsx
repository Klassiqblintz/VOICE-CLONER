"use client";
import "./pdf-tools.css";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlignJustify,
  ArrowDown,
  ArrowUp,
  Camera,
  CheckSquare,
  ChevronDown,
  Circle,
  Copy,
  Eraser,
  ListOrdered,
  Loader2,
  MousePointer2,
  Pencil,
  Save,
  Signature as SignatureIcon,
  Tags,
  Trash2,
  Type,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import { readPdfBytes, saveBytes, fileNameNoExt } from "@/lib/pdf-tools-engine";
import {
  buildFillablePdf,
  buildFilledPdf,
  createBlankPdf,
  cssToRect,
  defaultFieldSize,
  detectFonts,
  importExistingFields,
  newField,
  rectToCss,
  renderFormPages,
  type BlankOrientation,
  type BlankPageSize,
  type DetectedFont,
  type FieldValues,
  type FontFamily,
  type FormAnnotation,
  type FormField,
  type FormFieldKind,
  type RenderedFormPage,
  type SignatureValue,
  type TextAlign,
} from "@/lib/pdf-forms-engine";

type ToolId = "select" | "label" | "whiteout" | "reorder" | FormFieldKind;

const PLACE_TOOLS = ["text", "textarea", "checkbox", "radio", "dropdown", "signature"] as const;

const KIND_LABELS: Record<FormFieldKind, string> = {
  text: "Text field",
  textarea: "Textarea",
  checkbox: "Checkbox",
  radio: "Radio button",
  dropdown: "Dropdown",
  signature: "Signature box",
};

const NOTE_TOOLS: Record<"label" | "whiteout", string> = {
  label: "Label",
  whiteout: "Whiteout",
};

const STANDARD_FONTS: { family: FontFamily; label: string }[] = [
  { family: "helvetica", label: "Helvetica" },
  { family: "times", label: "Times" },
  { family: "courier", label: "Courier" },
];

const PALETTE = ["#000000", "#737373", "#e11d48", "#ea580c", "#ca8a04", "#16a34a", "#2563eb", "#7c3aed", "#ffffff"];

const ALIGNS: { id: TextAlign; label: string }[] = [
  { id: "left", label: "Left" },
  { id: "center", label: "Center" },
  { id: "right", label: "Right" },
];

function sanitizeText(value: string) {
  return value.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "");
}

function almostRect(a: { width: number; height: number }) {
  return Math.max(a.width, 14);
}

let fieldCounter = 0;
let radioGroupCounter = 1;

export function PdfForms() {
  const [fileName, setFileName] = useState<string>("");
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState<RenderedFormPage[]>([]);
  const [fields, setFields] = useState<FormField[]>([]);
  const [annotations, setAnnotations] = useState<FormAnnotation[]>([]);
  const [values, setValues] = useState<FieldValues>({});
  const [detectedFonts, setDetectedFonts] = useState<DetectedFont[]>([]);
  const [mode, setMode] = useState<"design" | "fill">("design");
  const [activeTool, setActiveTool] = useState<ToolId>("select");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedAnnoId, setSelectedAnnoId] = useState<string | null>(null);
  const [tabOrder, setTabOrder] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [focusFieldId, setFocusFieldId] = useState<string | null>(null);
  const [sigFor, setSigFor] = useState<string | null>(null);
  const [showBlankDialog, setShowBlankDialog] = useState(false);
  const [blankSize, setBlankSize] = useState<BlankPageSize>("a4");
  const [blankOrientation, setBlankOrientation] = useState<BlankOrientation>("portrait");
  const [blankPages, setBlankPages] = useState(1);
  const [defaultStyle, setDefaultStyle] = useState({
    font: "helvetica" as FontFamily,
    fontSize: 12,
    align: "left" as TextAlign,
    textColor: "#000000",
    borderColor: "#737373",
  });

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const pagesRef = useRef<RenderedFormPage[]>(pages);
  pagesRef.current = pages;
  const fieldsRef = useRef<FormField[]>(fields);
  fieldsRef.current = fields;
  const annotationsRef = useRef<FormAnnotation[]>(annotations);
  annotationsRef.current = annotations;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const activeToolRef = useRef<ToolId>(activeTool);
  activeToolRef.current = activeTool;

  const dragRef = useRef<{
    fieldId: string;
    pageIndex: number;
    startPagePt: { x: number; y: number };
    startRect: { x: number; y: number };
  } | null>(null);

  const resizeRef = useRef<{
    fieldId: string;
    pageIndex: number;
    handle: string;
    startPagePt: { x: number; y: number };
    startRect: { x: number; y: number; width: number; height: number };
  } | null>(null);

  const gestureRef = useRef<{
    kind: "marquee" | "drawField" | "drawAnno" | "clickAnno";
    pageIndex: number;
    fieldKind?: FormFieldKind;
    anchorCss: { x: number; y: number };
    previewCss: { x: number; y: number; width: number; height: number };
  } | null>(null);

  const lastPlacedKindRef = useRef<FormFieldKind | null>(null);

  const cssPoint = useCallback((clientX: number, clientY: number, pageIndex: number) => {
    const container = containerRefs.current[pageIndex];
    if (!container) return { x: 0, y: 0 };
    const rect = container.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const toPdfPt = useCallback(
    (clientX: number, clientY: number, pageIndex: number) => {
      const page = pagesRef.current[pageIndex];
      if (!page) return { x: 0, y: 0 };
      const p = cssPoint(clientX, clientY, pageIndex);
      const [x, y] = page.viewport.convertToPdfPoint(p.x, p.y);
      return { x, y };
    },
    [cssPoint]
  );

  const loadFile = useCallback(async (file: File) => {
    setBusy("parse");
    try {
      const data = await readPdfBytes(file);
      const [rendered, imported, fonts] = await Promise.all([
        renderFormPages(data, 720),
        importExistingFields(data),
        detectFonts(data),
      ]);
      setBytes(data);
      setPages(rendered);
      setFields(imported.fields);
      setAnnotations([]);
      setValues(imported.initialValues);
      setDetectedFonts(fonts);
      setFileName(file.name);
      setMode("design");
      setActiveTool("select");
      setSelectedIds(new Set());
      setSelectedAnnoId(null);
      setTabOrder(imported.fields.map((f) => f.id));
      toast(
        imported.fields.length === 0
          ? "PDF loaded — choose a tool to add fields"
          : `Loaded ${imported.fields.length} existing field${imported.fields.length === 1 ? "" : "s"}`,
        "success"
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to read PDF", "error");
    } finally {
      setBusy(null);
    }
  }, []);

  const loadBlank = useCallback(
    async (size: BlankPageSize, orientation: BlankOrientation, pages: number) => {
      setBusy("parse");
      setShowBlankDialog(false);
      try {
        const data = await createBlankPdf(pages, size, orientation);
        const rendered = await renderFormPages(data, 720);
        setBytes(data);
        setPages(rendered);
        setFields([]);
        setAnnotations([]);
        setValues({});
        setDetectedFonts([]);
        setFileName(`blank-${size}-${orientation}.pdf`);
        setMode("design");
        setActiveTool("select");
        setSelectedIds(new Set());
        setSelectedAnnoId(null);
        setTabOrder([]);
        toast("Blank sheet created — add fields", "success");
      } catch (err) {
        toast(err instanceof Error ? err.message : "Failed to create PDF", "error");
      } finally {
        setBusy(null);
      }
    },
    []
  );

  const reset = useCallback(() => {
    setBytes(null);
    setPages([]);
    setFields([]);
    setAnnotations([]);
    setValues({});
    setDetectedFonts([]);
    setMode("design");
    setActiveTool("select");
    setSelectedIds(new Set());
    setSelectedAnnoId(null);
    setTabOrder([]);
    setFileName("");
  }, []);

  useEffect(() => {
    setTabOrder((prev) => {
      const ids = fieldsRef.current.map((f) => f.id);
      const merged = prev.filter((id) => ids.includes(id));
      for (const id of ids) {
        if (!merged.includes(id)) merged.push(id);
      }
      return merged;
    });
  }, [fields]);

  const updateField = useCallback((id: string, patch: Partial<FormField>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }, []);

  const renameGroup = useCallback((oldName: string, newName: string) => {
    setFields((prev) =>
      prev.map((f) => (f.kind === "radio" && f.name === oldName ? { ...f, name: newName } : f))
    );
  }, []);

  const removeFields = useCallback((ids: string[]) => {
    const idSet = new Set(ids);
    setFields((prev) => prev.filter((f) => !idSet.has(f.id)));
    setSelectedIds((prev) => new Set([...prev].filter((id) => !idSet.has(id))));
    setTabOrder((prev) => prev.filter((id) => !idSet.has(id)) || []);
  }, []);

  const placeField = useCallback(
    (pageIndex: number, css: { x: number; y: number; width: number; height: number }, kind: FormFieldKind) => {
      const page = pagesRef.current[pageIndex];
      if (!page) return;
      const rect = cssToRect(page.viewport, css);
      let name: string;
      let radioValue: string | undefined;
      if (kind === "radio") {
        if (lastPlacedKindRef.current !== "radio") radioGroupCounter += 1;
        lastPlacedKindRef.current = "radio";
        name = `radio-${radioGroupCounter}`;
        const groupCount = fieldsRef.current.filter((f) => f.kind === "radio" && f.name === name).length;
        radioValue = String.fromCharCode(65 + groupCount);
      } else {
        lastPlacedKindRef.current = kind;
        name = `${kind}-${++fieldCounter}`;
      }
      const field = newField(kind, pageIndex + 1, rect, name, { radioValue });
      field.required = false;
      field.textColor = defaultStyle.textColor;
      field.borderColor = defaultStyle.borderColor;
      field.font = defaultStyle.font;
      field.fontSize = defaultStyle.fontSize;
      field.fontSizeAuto = defaultStyle.fontSize === 0;
      field.align = defaultStyle.align;
      setFields((prev) => [...prev, field]);
      setSelectedAnnoId(null);
      setSelectedIds(new Set([field.id]));
    },
    [defaultStyle]
  );

  const addAnnotation = useCallback(
    (pageIndex: number, css: { x: number; y: number; width: number; height: number }, kind: "whiteout" | "label") => {
      const page = pagesRef.current[pageIndex];
      if (!page) return;
      const rect = cssToRect(page.viewport, css);
      const anno: FormAnnotation = {
        id: `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        kind,
        page: pageIndex + 1,
        rect,
        text: kind === "label" ? "Label" : "",
        font: defaultStyle.font,
        fontSize: defaultStyle.fontSize || 12,
        textColor: defaultStyle.textColor,
      };
      setAnnotations((prev) => [...prev, anno]);
      setSelectedIds(new Set());
      if (kind === "label") setSelectedAnnoId(anno.id);
      else setSelectedAnnoId(null);
    },
    [defaultStyle]
  );

  const updateAnnotation = useCallback((id: string, patch: Partial<FormAnnotation>) => {
    setAnnotations((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }, []);

  const removeAnnotation = useCallback((id: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    setSelectedAnnoId(null);
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (gestureRef.current) {
        const g = gestureRef.current;
        const page = pagesRef.current[g.pageIndex];
        const container = containerRefs.current[g.pageIndex];
        if (!page || !container) return;
        const rect = container.getBoundingClientRect();
        const cur = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        const preview = {
          x: Math.min(g.anchorCss.x, cur.x),
          y: Math.min(g.anchorCss.y, cur.y),
          width: Math.abs(cur.x - g.anchorCss.x),
          height: Math.abs(cur.y - g.anchorCss.y),
        };
        g.previewCss = preview;
        return;
      }
      if (resizeRef.current) {
        const r = resizeRef.current;
        const pt = toPdfPt(e.clientX, e.clientY, r.pageIndex);
        const start = r.startRect;
        let x = start.x;
        let y = start.y;
        let width = start.width;
        let height = start.height;
        const dx = pt.x - r.startPagePt.x;
        const dy = pt.y - r.startPagePt.y;
        if (r.handle.includes("e")) width = start.width + dx;
        if (r.handle.includes("w")) {
          x = start.x + dx;
          width = start.width - dx;
        }
        if (r.handle.includes("s")) height = start.height + dy;
        if (r.handle.includes("n")) {
          y = start.y + dy;
          height = start.height - dy;
        }
        if (width < 12) width = 12;
        if (height < 12) height = 12;
        setFields((prev) =>
          prev.map((f) => (f.id === r.fieldId ? { ...f, rect: { x, y, width, height } } : f))
        );
        return;
      }
      const drag = dragRef.current;
      if (!drag) return;
      const pt = toPdfPt(e.clientX, e.clientY, drag.pageIndex);
      setFields((prev) =>
        prev.map((f) =>
          f.id === drag.fieldId
            ? { ...f, rect: { x: drag.startRect.x + (pt.x - drag.startPagePt.x), y: drag.startRect.y + (pt.y - drag.startPagePt.y), width: f.rect.width, height: f.rect.height } }
            : f
        )
      );
    };

    const onUp = (e: PointerEvent) => {
      const g = gestureRef.current;
      if (g) {
        gestureRef.current = null;
        if (g.kind === "marquee") {
          const rect = g.previewCss;
          if (rect.width > 3 || rect.height > 3) {
            const hit = new Set<string>();
            for (const f of fieldsRef.current) {
              if (f.page !== g.pageIndex + 1) continue;
              const page = pagesRef.current[g.pageIndex];
              if (!page) continue;
              const css = rectToCss(page.viewport, f.rect);
              if (
                css.x < rect.x + rect.width &&
                css.x + css.width > rect.x &&
                css.y < rect.y + rect.height &&
                css.y + css.height > rect.y
              ) {
                hit.add(f.id);
              }
            }
            if (hit.size > 0) setSelectedIds(hit);
          }
        } else if (g.kind === "drawField" && g.fieldKind) {
          const rect = g.previewCss;
          const threshold = Math.max(8, Math.min(24, almostRect(rect)));
          if (rect.width < threshold && rect.height < threshold) {
            const size = defaultFieldSize(g.fieldKind);
            placeField(g.pageIndex, { x: rect.x - size.width / 2, y: rect.y - size.height / 2, width: size.width, height: size.height }, g.fieldKind);
          } else {
            placeField(g.pageIndex, { ...rect, width: Math.max(12, rect.width), height: Math.max(12, rect.height) }, g.fieldKind);
          }
        } else if (g.kind === "drawAnno") {
          const rect = g.previewCss;
          if (rect.width > 4 || rect.height > 4) {
            addAnnotation(g.pageIndex, { ...rect, width: Math.max(12, rect.width), height: Math.max(12, rect.height) }, "whiteout");
          }
        } else if (g.kind === "clickAnno") {
          const size = defaultFieldSize("text");
          addAnnotation(g.pageIndex, { x: g.anchorCss.x - 8, y: g.anchorCss.y - 8, width: size.width, height: size.height }, "label");
        }
        return;
      }
      dragRef.current = null;
      resizeRef.current = null;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeField, addAnnotation, toPdfPt]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) return;
      if (modeRef.current !== "design") return;
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedAnnoId) {
          removeAnnotation(selectedAnnoId);
        } else if (selectedIds.size > 0) {
          removeFields([...selectedIds]);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedAnnoId, selectedIds, removeAnnotation, removeFields]);

  const startFieldDrag = useCallback(
    (field: FormField, e: React.PointerEvent) => {
      e.stopPropagation();
      dragRef.current = {
        fieldId: field.id,
        pageIndex: field.page - 1,
        startPagePt: toPdfPt(e.clientX, e.clientY, field.page - 1),
        startRect: { x: field.rect.x, y: field.rect.y },
      };
    },
    [toPdfPt]
  );

  const startResize = useCallback(
    (field: FormField, handle: string, e: React.PointerEvent) => {
      e.stopPropagation();
      resizeRef.current = {
        fieldId: field.id,
        pageIndex: field.page - 1,
        handle,
        startPagePt: toPdfPt(e.clientX, e.clientY, field.page - 1),
        startRect: { ...field.rect },
      };
    },
    [toPdfPt]
  );

  const selectField = useCallback((id: string, additive: boolean) => {
    setActiveTool("select");
    setSelectedAnnoId(null);
    setSelectedIds((prev) => {
      if (additive) {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }
      return new Set([id]);
    });
  }, []);

  const duplicateSelected = useCallback(() => {
    const sel = [...selectedIds];
    if (sel.length === 0) return;
    const newFields: FormField[] = [];
    for (const id of sel) {
      const f = fieldsRef.current.find((x) => x.id === id);
      if (!f) continue;
      const copy = newField(f.kind, f.page, { ...f.rect, x: f.rect.x + 14, y: f.rect.y + 14 }, `${f.name}-copy`, {
        radioValue: f.radioValue,
      });
      copy.options = [...f.options];
      copy.required = f.required;
      copy.maxLength = f.maxLength;
      const field = {
        ...copy,
        font: f.font,
        fontSize: f.fontSize,
        fontSizeAuto: f.fontSizeAuto,
        align: f.align,
        borderColor: f.borderColor,
        textColor: f.textColor,
        comb: f.comb,
        multiSelect: f.multiSelect,
        imported: false,
      };
      newFields.push(field);
    }
    setFields((prev) => [...prev, ...newFields]);
    setSelectedIds(new Set(newFields.map((f) => f.id)));
  }, [selectedIds]);

  const alignSelected = useCallback((dir: "left" | "right" | "top" | "bottom") => {
    const sel = fieldsRef.current.filter((f) => selectedIds.has(f.id));
    if (sel.length < 2) return;
    const minX = Math.min(...sel.map((f) => f.rect.x));
    const maxX = Math.max(...sel.map((f) => f.rect.x + f.rect.width));
    const minY = Math.min(...sel.map((f) => f.rect.y));
    const maxY = Math.max(...sel.map((f) => f.rect.y + f.rect.height));
    const map = new Map(sel.map((f) => [f.id, f]));
    setFields((prev) =>
      prev.map((f) => {
        const orig = map.get(f.id);
        if (!orig) return f;
        const rect = { ...f.rect };
        if (dir === "left") rect.x = minX;
        else if (dir === "right") rect.x = maxX - rect.width;
        else if (dir === "top") rect.y = maxY - rect.height;
        else if (dir === "bottom") rect.y = minY;
        return { ...f, rect };
      })
    );
  }, [selectedIds]);

  const distributeSelected = useCallback((axis: "h" | "v") => {
    const sel = fieldsRef.current
      .filter((f) => selectedIds.has(f.id))
      .sort((a, b) => (axis === "h" ? a.rect.x - b.rect.x : a.rect.y - b.rect.y));
    if (sel.length < 3) return;
    const first = axis === "h" ? sel[0].rect.x : sel[0].rect.y;
    const last = axis === "h" ? sel[sel.length - 1].rect.x : sel[sel.length - 1].rect.y;
    const gap = (last - first) / (sel.length - 1);
    const order = new Map(sel.map((f, i) => [f.id, i]));
    setFields((prev) =>
      prev.map((f) => {
        const i = order.get(f.id);
        if (i === undefined) return f;
        const pos = first + gap * i;
        return { ...f, rect: axis === "h" ? { ...f.rect, x: pos } : { ...f.rect, y: pos } };
      })
    );
  }, [selectedIds]);

  const sortTabOrder = useCallback((mode: "rows" | "columns") => {
    const sorted = [...fieldsRef.current].sort((a, b) => {
      if (mode === "rows") {
        const rowKey = (f: FormField) => Math.floor(f.rect.y / 30);
        if (a.page !== b.page) return a.page - b.page;
        const ra = rowKey(a);
        const rb = rowKey(b);
        if (ra !== rb) return ra - rb;
        return a.rect.x - b.rect.x;
      }
      if (a.page !== b.page) return a.page - b.page;
      if (Math.abs(a.rect.x - b.rect.x) > 80) return a.rect.x - b.rect.x;
      return a.rect.y - b.rect.y;
    });
    setTabOrder(sorted.map((f) => f.id));
  }, []);

  const moveTabOrder = useCallback((id: string, dir: -1 | 1) => {
    setTabOrder((prev) => {
      const i = prev.indexOf(id);
      if (i === -1) return prev;
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      const t = next[i];
      next[i] = next[j];
      next[j] = t;
      return next;
    });
  }, []);

  const setValue = useCallback(
    (id: string, value: FieldValues[string]) => {
      setValues((prev) => ({ ...prev, [id]: value }));
      if (modeRef.current === "design") setMode("fill");
    },
    []
  );

  const setRadio = useCallback((field: FormField, checked: boolean) => {
    setValues((prev) => {
      const next: FieldValues = { ...prev };
      if (checked) {
        for (const f of fieldsRef.current) {
          if (f.kind === "radio" && f.name === field.name) next[f.id] = false;
        }
        next[field.id] = true;
      } else {
        next[field.id] = false;
      }
      return next;
    });
    if (modeRef.current === "design") setMode("fill");
  }, []);

  const openSignature = useCallback((fieldId: string) => {
    setSigFor(fieldId);
    setMode("fill");
  }, []);

  const selectedField = useCallback((id: string) => fields.find((f) => f.id === id), [fields]);

  const missingRequired = useCallback((): string[] => {
    const missing: string[] = [];
    for (const field of fields.filter((f) => f.required)) {
      if (field.kind === "radio") {
        const groupHas = fields.some(
          (f) => f.kind === "radio" && f.name === field.name && values[f.id] === true
        );
        if (!groupHas) missing.push(field.name);
        continue;
      }
      const v = values[field.id];
      const empty =
        field.kind === "checkbox"
          ? v !== true
          : typeof v === "string"
            ? !v.trim()
            : typeof v === "boolean"
              ? !v
              : true;
      if (empty) missing.push(field.name);
    }
    return missing;
  }, [fields, values]);

  const downloadFillable = useCallback(async () => {
    if (!bytes) return;
    setBusy("build");
    try {
      const out = await buildFillablePdf(bytes, fields, { annotations, tabOrder });
      saveBytes(out, `${fileNameNoExt(fileName)}-fillable.pdf`, "application/pdf");
      toast("Fillable PDF downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Export failed", "error");
    } finally {
      setBusy(null);
    }
  }, [bytes, fields, annotations, tabOrder, fileName]);

  const downloadFlattened = useCallback(async () => {
    if (!bytes) return;
    const missing = missingRequired();
    if (missing.length > 0) {
      toast(`Fill required fields first: ${missing.slice(0, 3).join(", ")}${missing.length > 3 ? "…" : ""}`, "error");
      return;
    }
    setBusy("build");
    try {
      const out = await buildFilledPdf(bytes, fields, values, { flatten: true, annotations, tabOrder });
      saveBytes(out, `${fileNameNoExt(fileName)}-filled.pdf`, "application/pdf");
      toast("Flattened PDF downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Export failed", "error");
    } finally {
      setBusy(null);
    }
  }, [bytes, fields, values, annotations, tabOrder, fileName, missingRequired]);

  const downloadInteractive = useCallback(async () => {
    if (!bytes) return;
    setBusy("build");
    try {
      const out = await buildFilledPdf(bytes, fields, values, { flatten: false, annotations, tabOrder });
      saveBytes(out, `${fileNameNoExt(fileName)}-filled.pdf`, "application/pdf");
      toast("Filled interactive PDF downloaded", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Export failed", "error");
    } finally {
      setBusy(null);
    }
  }, [bytes, fields, values, annotations, tabOrder, fileName]);

  if (busy === "parse") {
    return (
      <div className="pdf-tools-panel flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl p-8 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Reading PDF… (processed locally in your browser)</p>
      </div>
    );
  }

  if (!bytes || pages.length === 0) {
    return (
      <div className="space-y-4">
        <div
          className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/40 px-4 py-12 text-center transition-colors"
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
            — then add fields, reorder, or fill it in-browser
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
        <div className="text-center">
          <Button type="button" variant="outline" onClick={() => setShowBlankDialog(true)}>
            <Pencil className="h-4 w-4" />
            Start with a blank sheet
          </Button>
        </div>
        {showBlankDialog && (
          <BlankSheetDialog
            size={blankSize}
            orientation={blankOrientation}
            pages={blankPages}
            onSize={setBlankSize}
            onOrientation={setBlankOrientation}
            onPages={setBlankPages}
            onCancel={() => setShowBlankDialog(false)}
            onCreate={() => void loadBlank(blankSize, blankOrientation, blankPages)}
          />
        )}
      </div>
    );
  }

  const selectedMultiple = selectedIds.size > 1;
  const singleSelectedId = selectedIds.size === 1 ? [...selectedIds][0] : null;
  const singleField = singleSelectedId ? selectedField(singleSelectedId) : null;
  const selectedAnno = selectedAnnoId ? annotations.find((a) => a.id === selectedAnnoId) ?? null : null;
  const placingTool = activeTool !== "select" && activeTool !== "label" && activeTool !== "whiteout" && activeTool !== "reorder";

  return (
    <div className="space-y-4">
      <Toolbar
        mode={mode}
        activeTool={activeTool}
        onTool={(t) => {
          setActiveTool((prev) => (t === prev ? "select" : t));
          setSelectedAnnoId(null);
        }}
        onToggleMode={() => {
          if (mode === "fill") {
            setMode("design");
            setActiveTool("select");
          } else {
            setMode("fill");
            setActiveTool("select");
          }
        }}
        onApply={downloadFillable}
        busy={busy === "build"}
        fileName={fileName}
        pages={pages.length}
        fieldCount={fields.length}
        onReset={reset}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          {pages.map((page, pageIdx) => {
            const pageFields = fields.filter((f) => f.page === pageIdx + 1);
            const pageAnno = annotations.filter((a) => a.page === pageIdx + 1);
            const gesture = gestureRef.current && gestureRef.current.pageIndex === pageIdx ? gestureRef.current.previewCss : null;
            return (
              <div
                key={page.index}
                ref={(el) => {
                  containerRefs.current[pageIdx] = el;
                }}
                className={cn(
                  "relative mx-auto overflow-hidden rounded-xl border border-border bg-white shadow-sm",
                  mode === "design" && placingTool && "cursor-crosshair",
                  mode === "design" && !placingTool && activeTool === "label" && "cursor-copy",
                  mode === "design" && activeTool === "whiteout" && "cursor-cell"
                )}
                style={{ width: page.cssWidth, height: page.cssHeight }}
                onPointerDown={(e) => {
                  if (mode !== "design") return;
                  const pos = cssPoint(e.clientX, e.clientY, pageIdx);
                  if (activeTool === "select") {
                    gestureRef.current = { kind: "marquee", pageIndex: pageIdx, anchorCss: pos, previewCss: { x: pos.x, y: pos.y, width: 0, height: 0 } };
                  } else if (activeTool === "whiteout") {
                    gestureRef.current = { kind: "drawAnno", pageIndex: pageIdx, anchorCss: pos, previewCss: { x: pos.x, y: pos.y, width: 0, height: 0 } };
                  } else if (activeTool === "label") {
                    gestureRef.current = { kind: "clickAnno", pageIndex: pageIdx, anchorCss: pos, previewCss: { x: pos.x, y: pos.y, width: 0, height: 0 } };
                  } else {
                    gestureRef.current = { kind: "drawField", pageIndex: pageIdx, fieldKind: activeTool as FormFieldKind, anchorCss: pos, previewCss: { x: pos.x, y: pos.y, width: 0, height: 0 } };
                  }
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

                {mode === "design" && gesture && (
                  <div
                    className={cn(
                      "pointer-events-none absolute border",
                      activeTool === "select" ? "border-accent bg-accent/20" : "border-black/70 bg-black/10"
                    )}
                    style={{ left: gesture.x, top: gesture.y, width: gesture.width, height: gesture.height }}
                  />
                )}

                {pageAnno.map((anno) => {
                  const css = rectToCss(page.viewport, anno.rect);
                  return (
                    <AnnotationOverlay
                      key={anno.id}
                      anno={anno}
                      css={css}
                      design={mode === "design"}
                      selected={selectedAnnoId === anno.id}
                      onSelect={() => {
                        if (mode === "design") {
                          setSelectedAnnoId(anno.id);
                          setSelectedIds(new Set());
                        }
                      }}
                      onStartDrag={(e) => {
                        e.stopPropagation();
                        if (mode !== "design") return;
                        const startPt = toPdfPt(e.clientX, e.clientY, anno.page - 1);
                        dragRef.current = { fieldId: anno.id, pageIndex: anno.page - 1, startPagePt: startPt, startRect: { x: anno.rect.x, y: anno.rect.y } };
                      }}
                    />
                  );
                })}

                {mode === "design" && (
                  <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-black/70 px-2 py-0.5 text-xs font-medium text-white">
                    {page.index}
                  </span>
                )}

                {pageFields.map((field) => {
                  const css = rectToCss(page.viewport, field.rect);
                  if (mode === "design") {
                    return (
                      <FieldDesignOverlay
                        key={field.id}
                        field={field}
                        css={css}
                        interactive={activeTool === "select"}
                        selected={selectedIds.has(field.id)}
                        onSelect={(additive, e) => {
                          selectField(field.id, additive);
                          if (!additive) startFieldDrag(field, e);
                        }}
                        onResizeStart={(handle, e) => startResize(field, handle, e)}
                        onDoubleClick={() => {
                          setMode("fill");
                          setFocusFieldId(field.id);
                          setSelectedIds(new Set());
                        }}
                      />
                    );
                  }
                  return (
                    <FieldFillOverlay
                      key={field.id}
                      field={field}
                      css={css}
                      value={values[field.id]}
                      autoFocus={focusFieldId === field.id}
                      onValue={(v) => {
                        if (field.kind === "radio") setRadio(field, v === true);
                        else setValue(field.id, v);
                      }}
                      onSign={() => openSignature(field.id)}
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
          {mode === "fill" ? (
            <div className="pdf-tools-panel rounded-2xl p-4">
              <h3 className="mb-3 text-sm font-semibold text-foreground">Fill & download</h3>
              <Button type="button" className="w-full" onClick={downloadFlattened} loading={busy === "build"}>
                <Save className="h-4 w-4" />
                Download filled PDF (flat)
              </Button>
              <Button
                type="button"
                variant="outline"
                className="mt-2 w-full"
                onClick={downloadInteractive}
                loading={busy === "build"}
              >
                Download filled PDF (editable)
              </Button>
              <p className="mt-3 text-xs text-muted-foreground">
                Required fields are checked before flattening. Signatures are stamped into the document.
              </p>
            </div>
          ) : activeTool === "reorder" ? (
            <ReorderPanel
              fields={fields}
              tabOrder={tabOrder}
              onMove={moveTabOrder}
              onSort={sortTabOrder}
            />
          ) : singleField ? (
            <FieldProperties
              field={singleField}
              detectedFonts={detectedFonts}
              onPatch={(patch) => updateField(singleField.id, patch)}
              onNameChange={(name) => {
                if (singleField.kind === "radio") renameGroup(singleField.name, name);
                else updateField(singleField.id, { name });
              }}
              onRemove={() => removeFields([singleField.id])}
              onDuplicate={duplicateSelected}
            />
          ) : selectedMultiple ? (
            <MultiSelectPanel
              onAlign={alignSelected}
              onDistribute={distributeSelected}
              onDuplicate={duplicateSelected}
              onDelete={() => removeFields([...selectedIds])}
            />
          ) : selectedAnno ? (
            <AnnotationProperties
              anno={selectedAnno}
              detectedFonts={detectedFonts}
              onPatch={(patch) => updateAnnotation(selectedAnno.id, patch)}
              onRemove={() => removeAnnotation(selectedAnno.id)}
            />
          ) : (
            <ToolConfigPanel
              activeTool={activeTool}
              defaultStyle={defaultStyle}
              onStyle={(patch) => setDefaultStyle((prev) => ({ ...prev, ...patch }))}
            />
          )}
        </div>
      </div>

      {sigFor && (
        <SignatureModal
          field={selectedField(sigFor) ?? null}
          value={values[sigFor]}
          onApply={(v) => {
            setValues((prev) => ({ ...prev, [sigFor]: v }));
            setSigFor(null);
          }}
          onClear={() => {
            setValues((prev) => ({ ...prev, [sigFor]: { kind: "text", text: "" } }));
            setSigFor(null);
          }}
          onClose={() => setSigFor(null)}
        />
      )}
    </div>
  );
}

function Toolbar(props: {
  mode: "design" | "fill";
  activeTool: ToolId;
  onTool: (t: ToolId) => void;
  onToggleMode: () => void;
  onApply: () => void;
  busy: boolean;
  fileName: string;
  pages: number;
  fieldCount: number;
  onReset: () => void;
}) {
  const { mode, activeTool, onTool, onToggleMode, onApply, busy, fileName, pages, fieldCount, onReset } = props;
  const btn = (id: ToolId, label: string, icon: React.ReactNode, disabled = false) => (
    <button
      key={id}
      type="button"
      disabled={disabled || (mode === "fill" && id !== "select")}
      onClick={() => onTool(id)}
      title={label}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        activeTool === id
          ? "border-accent bg-accent/10 text-accent"
          : "border-border bg-card text-muted-foreground hover:text-foreground"
      )}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
  return (
    <div className="pdf-tools-panel rounded-2xl p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5">
          <span className="mr-1 h-8 w-1 rounded-full bg-accent" />
          {btn("select", "Select", <MousePointer2 className="h-3.5 w-3.5" />)}
          {btn("label", "Label", <Tags className="h-3.5 w-3.5" />)}
          {btn("whiteout", "Whiteout", <Eraser className="h-3.5 w-3.5" />)}
          {btn("reorder", "Reorder", <ListOrdered className="h-3.5 w-3.5" />)}
        </div>
        <div className="h-5 w-px bg-border" />
        <div className="flex items-center gap-1.5">
          {btn("text", "Text field", <Type className="h-3.5 w-3.5" />)}
          {btn("textarea", "Textarea", <AlignJustify className="h-3.5 w-3.5" />)}
          {btn("radio", "Radio", <Circle className="h-3.5 w-3.5" />)}
          {btn("checkbox", "Checkbox", <CheckSquare className="h-3.5 w-3.5" />)}
          {btn("dropdown", "Dropdown", <ChevronDown className="h-3.5 w-3.5" />)}
          {btn("signature", "Signature box", <SignatureIcon className="h-3.5 w-3.5" />)}
        </div>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <span className="hidden text-xs text-muted-foreground md:inline">
            {fileName}
            {pages > 0 && ` · ${pages} p · ${fieldCount} f`}
          </span>
          <button
            type="button"
            onClick={onToggleMode}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-accent hover:text-accent"
          >
            <Pencil className="h-3.5 w-3.5" />
            {mode === "design" ? "Stop editing fields" : "Make fields editable"}
          </button>
          <Button type="button" size="sm" onClick={onApply} loading={busy}>
            <Save className="h-4 w-4" />
            Apply changes
          </Button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title="New file"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      {mode === "design" && (
        <p className="mt-2 text-xs text-muted-foreground">
          {activeTool === "select"
            ? "Click a field to select it, drag to move, use the corner handles to resize. Double-click a text field to type into it."
            : activeTool === "label"
              ? "Click the page to place a text label."
              : activeTool === "whiteout"
                ? "Drag on the page to cover content with white."
                : activeTool === "reorder"
                  ? "Arrange the tab order in the panel on the right."
                  : `Drag or click the page to add a ${KIND_LABELS[activeTool as FormFieldKind].toLowerCase()}.`}
        </p>
      )}
    </div>
  );
}

function BlankSheetDialog(props: {
  size: BlankPageSize;
  orientation: BlankOrientation;
  pages: number;
  onSize: (s: BlankPageSize) => void;
  onOrientation: (o: BlankOrientation) => void;
  onPages: (n: number) => void;
  onCancel: () => void;
  onCreate: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={props.onCancel}>
      <div className="pdf-tools-panel w-full max-w-md rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold text-foreground">New blank sheet</h3>
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <Label>Page size</Label>
              <div className="flex gap-2">
                {(["a4", "letter"] as BlankPageSize[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => props.onSize(s)}
                    className={cn(
                      "flex-1 rounded-lg border px-3 py-2 text-sm font-medium capitalize",
                      props.size === s ? "border-accent bg-accent/10 text-accent" : "border-border text-muted-foreground"
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <Label>Orientation</Label>
              <div className="flex gap-2">
                {(["portrait", "landscape"] as BlankOrientation[]).map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => props.onOrientation(o)}
                    className={cn(
                      "flex-1 rounded-lg border px-3 py-2 text-sm font-medium capitalize",
                      props.orientation === o ? "border-accent bg-accent/10 text-accent" : "border-border text-muted-foreground"
                    )}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="blank-pages">Pages</Label>
              <Input
                id="blank-pages"
                type="number"
                min={1}
                max={99}
                value={props.pages}
                onChange={(e) => props.onPages(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
              />
            </div>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={props.onCancel}>
            Cancel
          </Button>
          <Button type="button" onClick={props.onCreate}>
            Create sheet
          </Button>
        </div>
      </div>
    </div>
  );
}

function ToolConfigPanel(props: {
  activeTool: ToolId;
  defaultStyle: { font: FontFamily; fontSize: number; align: TextAlign; textColor: string; borderColor: string };
  onStyle: (patch: { font?: FontFamily; fontSize?: number; align?: TextAlign; textColor?: string; borderColor?: string }) => void;
}) {
  const { activeTool, defaultStyle, onStyle } = props;
  if (activeTool === "select" || activeTool === "reorder") {
    return (
      <div className="pdf-tools-panel rounded-2xl p-4">
        <p className="text-sm text-muted-foreground">
          {activeTool === "select"
            ? "Select a field on the page to edit its properties. Drag the selection box to select multiple fields at once."
            : "Use the Reorder panel to set the tab order of your fields."}
        </p>
      </div>
    );
  }
  const isField = activeTool !== "label" && activeTool !== "whiteout";
  return (
    <div className="pdf-tools-panel rounded-2xl p-4">
      <h3 className="mb-1 text-sm font-semibold text-foreground">
        {isField ? `Adding a ${KIND_LABELS[activeTool as FormFieldKind].toLowerCase()}` : `${NOTE_TOOLS[activeTool as "label" | "whiteout"]} tool`}
      </h3>
      <p className="mb-4 text-xs text-muted-foreground">
        {isField
          ? "Drag or click the page to place one. You can change everything on a selected field afterwards."
          : "Drag or click the page to apply it."}
      </p>
      {isField && (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="def-font">Default font</Label>
            <select
              id="def-font"
              value={defaultStyle.font}
              onChange={(e) => onStyle({ font: e.target.value as FontFamily })}
              className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            >
              {STANDARD_FONTS.map((f) => (
                <option key={f.family} value={f.family}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <ColorField label="Text color" value={defaultStyle.textColor} onChange={(v) => onStyle({ textColor: v })} />
            <ColorField label="Border" value={defaultStyle.borderColor} onChange={(v) => onStyle({ borderColor: v })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="def-pt">Font size</Label>
              <Input
                id="def-pt"
                type="number"
                min={4}
                max={96}
                value={defaultStyle.fontSize}
                onChange={(e) => onStyle({ fontSize: Math.max(0, Number(e.target.value) || 0) })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="def-align">Alignment</Label>
              <select
                id="def-align"
                value={defaultStyle.align}
                onChange={(e) => onStyle({ align: e.target.value as TextAlign })}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              >
                {ALIGNS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ColorField(props: { label: string; value: string; onChange: (v: string) => void; allowTransparent?: boolean }) {
  const { label, value, onChange, allowTransparent } = props;
  return (
    <div className="space-y-1">
      <Label>
        {label}
        <span className="ml-1 text-[10px] font-normal text-muted-foreground">#{value.replace("#", "")}</span>
      </Label>
      <div className="flex items-center gap-1">
        <input type="color" value={value.startsWith("#") ? value : "#000000"} onChange={(e) => onChange(e.target.value)} className="h-9 w-9 shrink-0 cursor-pointer rounded-md border border-border bg-transparent p-0.5" />
        <div className="flex items-center gap-0.5">
          {PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              title={c}
              onClick={() => onChange(c)}
              className={cn("h-5 w-5 rounded-full border", c === value && "ring-2 ring-accent ring-offset-1")}
              style={{ backgroundColor: c, borderColor: c === "#ffffff" ? "#d4d4d4" : c }}
            />
          ))}
        </div>
        {allowTransparent && (
          <button
            type="button"
            onClick={() => onChange("transparent")}
            className={cn(
              "flex h-5 w-5 items-center justify-center rounded-full border border-dashed text-[10px]",
              value === "transparent" && "ring-2 ring-accent ring-offset-1"
            )}
            title="No border"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}

function FieldProperties(props: {
  field: FormField;
  detectedFonts: DetectedFont[];
  onPatch: (patch: Partial<FormField>) => void;
  onNameChange: (name: string) => void;
  onRemove: () => void;
  onDuplicate: () => void;
}) {
  const { field, detectedFonts, onPatch, onNameChange, onRemove, onDuplicate } = props;
  const isText = field.kind === "text" || field.kind === "textarea";
  const isRadio = field.kind === "radio";
  const fontOptions = [
    ...STANDARD_FONTS.map((f) => ({ value: f.family, label: f.label, group: "Standard" })),
    ...(field.imported || detectedFonts.length > 0
      ? detectedFonts.map((d) => ({ value: d.family, label: d.display, group: "Document" }))
      : []),
  ];
  return (
    <div className="pdf-tools-panel rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">
          {KIND_LABELS[field.kind]}
          <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-normal text-muted-foreground">
            {field.page}
          </span>
        </h3>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={onDuplicate}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title="Duplicate"
          >
            <Copy className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
            title="Delete field"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="fp-name">
            {isRadio ? "Radio group name" : "Field name"}
            {isRadio && <span className="ml-1 text-[10px] font-normal text-muted-foreground">(renames all in group)</span>}
          </Label>
          <Input id="fp-name" value={field.name} onChange={(e) => onNameChange(e.target.value)} />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="fp-w">Width (pt)</Label>
            <Input
              id="fp-w"
              type="number"
              min={8}
              value={Math.round(field.rect.width * 10) / 10}
              onChange={(e) => onPatch({ rect: { ...field.rect, width: Math.max(8, Number(e.target.value) || 0) } })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="fp-h">Height (pt)</Label>
            <Input
              id="fp-h"
              type="number"
              min={8}
              value={Math.round(field.rect.height * 10) / 10}
              onChange={(e) => onPatch({ rect: { ...field.rect, height: Math.max(8, Number(e.target.value) || 0) } })}
            />
          </div>
        </div>

        {isText && (
          <>
            <div className="space-y-1">
              <Label htmlFor="fp-font">Font</Label>
              <select
                id="fp-font"
                value={field.font}
                onChange={(e) => onPatch({ font: e.target.value as FontFamily })}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              >
                {fontOptions.map((f) => (
                  <option key={`${f.group}-${f.value}`} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="fp-size">Font size</Label>
                <Input
                  id="fp-size"
                  type="number"
                  min={0}
                  max={96}
                  value={field.fontSizeAuto ? "" : field.fontSize}
                  placeholder="Auto"
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (!e.target.value) onPatch({ fontSizeAuto: true, fontSize: field.fontSize });
                    else onPatch({ fontSize: Math.max(4, Math.min(96, n)), fontSizeAuto: false });
                  }}
                />
                <p className="text-[10px] text-muted-foreground">Empty = Auto size</p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="fp-align">Alignment</Label>
                <select
                  id="fp-align"
                  value={field.align}
                  onChange={(e) => onPatch({ align: e.target.value as TextAlign })}
                  className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                >
                  {ALIGNS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <ColorField label="Text color" value={field.textColor} onChange={(v) => onPatch({ textColor: v })} />
              <ColorField label="Border" value={field.borderColor} onChange={(v) => onPatch({ borderColor: v })} allowTransparent />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="fp-maxlen">Max length</Label>
                <Input
                  id="fp-maxlen"
                  type="number"
                  min={0}
                  value={field.maxLength ?? ""}
                  onChange={(e) => onPatch({ maxLength: e.target.value ? Math.max(1, Number(e.target.value)) : undefined })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fp-comb">Divide into N boxes</Label>
                <Input
                  id="fp-comb"
                  type="number"
                  min={0}
                  disabled={field.kind === "textarea"}
                  value={field.comb && field.maxLength ? field.maxLength : ""}
                  onChange={(e) => {
                    const n = e.target.value ? Math.max(1, Number(e.target.value)) : 0;
                    onPatch({ comb: n > 0, maxLength: n > 0 ? n : field.maxLength });
                  }}
                  placeholder={field.kind === "textarea" ? "text areas only" : "0 = off"}
                />
              </div>
            </div>
          </>
        )}

        {field.kind === "dropdown" && (
          <>
            <div className="space-y-1">
              <Label htmlFor="fp-opts">Options (one per line)</Label>
              <Textarea
                id="fp-opts"
                rows={4}
                value={field.options.join("\n")}
                onChange={(e) =>
                  onPatch({ options: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })
                }
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="fp-multi">Allow multiple selection</Label>
              <Switch id="fp-multi" checked={field.multiSelect} onCheckedChange={(v) => onPatch({ multiSelect: v })} />
            </div>
            <div className="space-y-1">
              <ColorField label="Border" value={field.borderColor} onChange={(v) => onPatch({ borderColor: v })} allowTransparent />
            </div>
          </>
        )}

        {(field.kind === "checkbox" || field.kind === "radio") && (
          <div className="space-y-1">
            <ColorField label="Border" value={field.borderColor} onChange={(v) => onPatch({ borderColor: v })} allowTransparent />
          </div>
        )}

        {field.kind !== "radio" && field.kind !== "signature" && (
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="fp-req">Required field</Label>
            <Switch id="fp-req" checked={field.required} onCheckedChange={(v) => onPatch({ required: v })} />
          </div>
        )}

        {field.kind === "radio" && (
          <p className="text-xs text-muted-foreground">
            Radios sharing a group name are exclusive. "{field.radioValue || "?"}" is this option's value.
          </p>
        )}
        {field.kind === "signature" && (
          <p className="text-xs text-muted-foreground">
            Click the signature box in fill mode to type, draw, upload or capture a signature.
          </p>
        )}
        {field.imported && (
          <p className="text-xs text-muted-foreground">Imported from the existing PDF form.</p>
        )}
      </div>
    </div>
  );
}

function MultiSelectPanel(props: {
  onAlign: (dir: "left" | "right" | "top" | "bottom") => void;
  onDistribute: (axis: "h" | "v") => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const { onAlign, onDistribute, onDuplicate, onDelete } = props;
  return (
    <div className="pdf-tools-panel rounded-2xl p-4">
      <h3 className="mb-3 text-sm font-semibold text-foreground">Multiple fields selected</h3>
      <div className="space-y-3">
        <div className="space-y-1">
          <Label>Align</Label>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "left" as const, label: "⊢ Left" },
              { id: "right" as const, label: "⊣ Right" },
              { id: "top" as const, label: "⊤ Top" },
              { id: "bottom" as const, label: "⊥ Bottom" },
            ].map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => onAlign(a.id)}
                className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <Label>Distribute</Label>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => onDistribute("h")}
              className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              ⤢ Horizontally
            </button>
            <button
              type="button"
              onClick={() => onDistribute("v")}
              className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              ⤡ Vertically
            </button>
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={onDuplicate}>
            <Copy className="h-4 w-4" />
            Duplicate
          </Button>
          <Button type="button" variant="destructive" className="flex-1" onClick={onDelete}>
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}

function ReorderPanel(props: {
  fields: FormField[];
  tabOrder: string[];
  onMove: (id: string, dir: -1 | 1) => void;
  onSort: (mode: "rows" | "columns") => void;
}) {
  const { fields, tabOrder, onMove, onSort } = props;
  const byId = new Map(fields.map((f) => [f.id, f]));
  if (fields.length === 0) {
    return (
      <div className="pdf-tools-panel rounded-2xl p-4">
        <p className="text-sm text-muted-foreground">Add fields first — they appear here in tab order.</p>
      </div>
    );
  }
  return (
    <div className="pdf-tools-panel rounded-2xl p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Tab order</h3>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => onSort("rows")}
            className="rounded-md border border-border px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            Sort by rows
          </button>
          <button
            type="button"
            onClick={() => onSort("columns")}
            className="rounded-md border border-border px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            Sort by columns
          </button>
        </div>
      </div>
      <p className="mb-2 text-[11px] text-muted-foreground">Press Tab while filling jumps between fields in this order.</p>
      <ol className="max-h-[420px] space-y-1 overflow-y-auto pr-1">
        {tabOrder.map((id, i) => {
          const f = byId.get(id);
          if (!f) return null;
          return (
            <li
              key={id}
              className="flex items-center gap-2 rounded-lg border border-border bg-card px-2 py-1.5 text-sm"
            >
              <span className="w-5 text-center text-xs font-semibold text-muted-foreground">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">
                {KIND_LABELS[f.kind]}
                <span className="ml-1.5 text-xs text-muted-foreground">p{f.page}</span>
                <span className="ml-1.5 text-xs text-muted-foreground">· {f.name}</span>
              </span>
              <button
                type="button"
                onClick={() => onMove(id, -1)}
                disabled={i === 0}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
                title="Move up"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onMove(id, 1)}
                disabled={i === tabOrder.length - 1}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
                title="Move down"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function AnnotationProperties(props: {
  anno: FormAnnotation;
  detectedFonts: DetectedFont[];
  onPatch: (patch: Partial<FormAnnotation>) => void;
  onRemove: () => void;
}) {
  const { anno, detectedFonts, onPatch, onRemove } = props;
  if (anno.kind === "whiteout") {
    return (
      <div className="pdf-tools-panel rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">Whiteout</h3>
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs text-muted-foreground">Covers the content underneath with white in the output file.</p>
      </div>
    );
  }
  const fontOptions = [
    ...STANDARD_FONTS.map((f) => ({ value: f.family, label: f.label })),
    ...detectedFonts.map((d) => ({ value: d.family, label: d.display })),
  ];
  return (
    <div className="pdf-tools-panel rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Label</h3>
        <button
          type="button"
          onClick={onRemove}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="an-text">Text</Label>
          <Textarea
            id="an-text"
            rows={2}
            value={anno.text}
            onChange={(e) => onPatch({ text: sanitizeText(e.target.value) })}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="an-font">Font</Label>
            <select
              id="an-font"
              value={anno.font}
              onChange={(e) => onPatch({ font: e.target.value as FontFamily })}
              className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            >
              {fontOptions.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="an-size">Size</Label>
            <Input
              id="an-size"
              type="number"
              min={6}
              max={96}
              value={anno.fontSize}
              onChange={(e) => onPatch({ fontSize: Math.max(6, Math.min(96, Number(e.target.value) || 12)) })}
            />
          </div>
        </div>
        <ColorField label="Color" value={anno.textColor} onChange={(v) => onPatch({ textColor: v })} />
      </div>
    </div>
  );
}

interface FieldDesignOverlayProps {
  field: FormField;
  css: { x: number; y: number; width: number; height: number };
  interactive: boolean;
  selected: boolean;
  onSelect: (additive: boolean, e: React.PointerEvent) => void;
  onResizeStart: (handle: string, e: React.PointerEvent) => void;
  onDoubleClick: () => void;
}

function FieldDesignOverlay({ field, css, interactive, selected, onSelect, onResizeStart, onDoubleClick }: FieldDesignOverlayProps) {
  const handles: { id: string; pos: string; cursor: string; style: React.CSSProperties }[] = [
    { id: "nw", pos: "nw", cursor: "nwse-resize", style: { top: -4, left: -4 } },
    { id: "ne", pos: "ne", cursor: "nesw-resize", style: { top: -4, right: -4 } },
    { id: "sw", pos: "sw", cursor: "nesw-resize", style: { bottom: -4, left: -4 } },
    { id: "se", pos: "se", cursor: "nwse-resize", style: { bottom: -4, right: -4 } },
    { id: "n", pos: "tc", cursor: "ns-resize", style: { top: -4, left: "50%", transform: "translateX(-50%)" } },
    { id: "s", pos: "bc", cursor: "ns-resize", style: { bottom: -4, left: "50%", transform: "translateX(-50%)" } },
    { id: "e", pos: "cr", cursor: "ew-resize", style: { right: -4, top: "50%", transform: "translateY(-50%)" } },
    { id: "w", pos: "cl", cursor: "ew-resize", style: { left: -4, top: "50%", transform: "translateY(-50%)" } },
  ];
  const kindDot =
    field.kind === "checkbox" || field.kind === "radio"
      ? "small square/round"
      : field.kind === "dropdown"
        ? "▾"
        : field.kind === "signature"
          ? "✎"
          : "Aa";
  return (
    <div
      role="button"
      tabIndex={0}
      className={cn(
        "absolute select-none overflow-visible rounded border leading-tight outline-none",
        !interactive && "pointer-events-none",
        interactive && "cursor-move",
        selected ? "border-accent bg-accent/15 shadow-[0_0_0_1px_rgba(0,0,0,0.1)]" : "border-accent/70 bg-accent/10"
      )}
      style={{ left: css.x, top: css.y, width: css.width, height: css.height, minWidth: 14, minHeight: 14 }}
      onPointerDown={(e) => {
        if (!interactive) return;
        onSelect(e.shiftKey, e);
      }}
      onDoubleClick={(e) => {
        if (!interactive) return;
        e.stopPropagation();
        onDoubleClick();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") onDoubleClick();
      }}
    >
      <span
        className={cn(
          "pointer-events-none absolute -top-3 left-0 truncate rounded-t bg-accent px-1.5 py-px text-[10px] font-medium",
          selected ? "text-white" : "text-accent"
        )}
      >
        {KIND_LABELS[field.kind]}
        {field.required ? " *" : ""} · {field.name}
        {field.comb ? " · comb" : ""}
      </span>
      <span className="pointer-events-none absolute bottom-0 right-0 truncate px-1 text-[10px] text-muted-foreground">
        {kindDot}
      </span>
      {selected && interactive && (
        <>
          {handles.map((h) => (
            <span
              key={h.id}
              role="button"
              aria-label={`Resize ${h.id}`}
              className={cn("absolute z-10 h-2.5 w-2.5 rounded-sm border border-accent bg-white shadow", h.pos.startsWith("c") || h.pos.length === 2 ? "" : "")}
              style={{ ...h.style, cursor: h.cursor }}
              onPointerDown={(e) => {
                e.stopPropagation();
                onResizeStart(h.id, e);
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}

interface FieldFillOverlayProps {
  field: FormField;
  css: { x: number; y: number; width: number; height: number };
  value: FieldValues[string];
  autoFocus: boolean;
  onValue: (v: FieldValues[string]) => void;
  onSign: () => void;
}

function FieldFillOverlay({ field, css, value, autoFocus, onValue, onSign }: FieldFillOverlayProps) {
  const style: React.CSSProperties = {
    left: css.x,
    top: css.y,
    width: css.width,
    height: css.height,
    minWidth: css.width,
    minHeight: css.height,
  };
  const borderColor = field.borderColor === "transparent" ? "#d4d4d4" : field.borderColor;
  if (field.kind === "checkbox" || field.kind === "radio") {
    const checked = value === true;
    const round = field.kind === "radio";
    return (
      <button
        type="button"
        onClick={() => onValue(!checked)}
        style={{ ...style, minWidth: 20, minHeight: 20, borderColor }}
        className={cn(
          "absolute flex items-center justify-center border bg-white",
          round ? "rounded-full" : "rounded",
          field.required && "outline outline-2 outline-offset-1 outline-orange-400/60"
        )}
        aria-label={field.name}
      >
        {checked && <span className={cn(round ? "h-2.5 w-2.5 rounded-full bg-foreground" : "text-xs font-bold text-foreground")}>{round ? "" : "✓"}</span>}
      </button>
    );
  }
  if (field.kind === "dropdown") {
    if (field.multiSelect) {
      return (
        <select
          multiple
          value={
            typeof value === "string"
              ? value
                ? [value]
                : []
              : []
          }
          onChange={(e) =>
            onValue(Array.from(e.target.selectedOptions).map((o) => o.value).join(","))
          }
          style={{ ...style, borderColor }}
          className="absolute border bg-white text-xs"
        >
          {field.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    }
    return (
      <select
        value={typeof value === "string" ? value : ""}
        onChange={(e) => onValue(e.target.value)}
        style={{ ...style, borderColor }}
        className="absolute border bg-white text-xs"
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
  if (field.kind === "signature") {
    const sigVal = value as SignatureValue | undefined;
    return (
      <button
        type="button"
        onClick={onSign}
        style={{ ...style, borderColor, borderStyle: "dashed" }}
        className="absolute overflow-hidden border bg-white text-xs"
        title="Sign this field"
      >
        {sigVal?.kind === "image" && sigVal.dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sigVal.dataUrl} alt="" className="pointer-events-none h-full w-full object-contain p-1" />
        ) : sigVal?.kind === "text" && sigVal.text ? (
          <span className="block truncate px-1 text-left italic text-foreground" style={{ fontSize: Math.min(18, css.height * 0.45) }}>
            {sigVal.text.slice(0, 60)}
          </span>
        ) : (
          <span className="block px-1 text-left text-muted-foreground">Click to sign</span>
        )}
      </button>
    );
  }
  const common = {
    style: { ...style, borderColor } as React.CSSProperties,
    className: "absolute border bg-white text-xs" as const,
    autoFocus,
  };
  if (field.kind === "textarea") {
    return (
      <textarea
        {...common}
        value={typeof value === "string" ? value : ""}
        onChange={(e) => onValue(sanitizeText(e.target.value))}
        maxLength={field.maxLength}
        placeholder=" "
        className={cn(common.className, "resize-none px-1 py-0.5")}
      />
    );
  }
  return (
    <input
      {...common}
      type="text"
      value={typeof value === "string" ? value : ""}
      onChange={(e) => onValue(sanitizeText(e.target.value))}
      maxLength={field.maxLength}
      placeholder=" "
      className={cn(common.className, "px-1")}
    />
  );
}

function AnnotationOverlay(props: {
  anno: FormAnnotation;
  css: { x: number; y: number; width: number; height: number };
  design: boolean;
  selected: boolean;
  onSelect: () => void;
  onStartDrag: (e: React.PointerEvent) => void;
}) {
  const { anno, css, design, selected, onSelect, onStartDrag } = props;
  if (!design) {
    if (anno.kind === "whiteout") {
      return (
        <div
          className="pointer-events-none absolute bg-white"
          style={{ left: css.x, top: css.y, width: css.width, height: css.height }}
        />
      );
    }
    return (
      <div
        className="pointer-events-none absolute"
        style={{
          left: css.x,
          top: css.y,
          width: css.width,
          height: css.height,
          color: anno.textColor,
        }}
      >
        <span style={{ fontSize: anno.fontSize }}>{anno.text}</span>
      </div>
    );
  }
  if (anno.kind === "whiteout") {
    return (
      <div
        role="button"
        tabIndex={0}
        className={cn(
          "absolute cursor-move rounded border",
          selected ? "border-accent bg-white/70 ring-2 ring-accent/40" : "border-dashed border-border bg-white/40"
        )}
        style={{ left: css.x, top: css.y, width: css.width, height: css.height }}
        onPointerDown={(e) => {
          onSelect();
          onStartDrag(e);
        }}
      />
    );
  }
  return (
    <div
      role="button"
      tabIndex={0}
      className={cn(
        "absolute cursor-move rounded border",
        selected ? "border-accent bg-accent/10 ring-2 ring-accent/40" : "border-dashed border-border"
      )}
      style={{ left: css.x, top: css.y, width: css.width, height: css.height, color: anno.textColor }}
      onPointerDown={(e) => {
        onSelect();
        onStartDrag(e);
      }}
    >
      <span className="block truncate px-1 text-xs">{anno.text || "Label"}</span>
    </div>
  );
}

function SignatureModal(props: {
  field: FormField | null;
  value: FieldValues[string];
  onApply: (v: SignatureValue) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const { field, value, onApply, onClear, onClose } = props;
  const [tab, setTab] = useState<"type" | "draw" | "upload" | "camera">("type");
  const [typed, setTyped] = useState(
    value && typeof value === "object" && value.kind === "text" ? value.text : ""
  );
  const [drawData, setDrawData] = useState<string | null>(
    value && typeof value === "object" && value.kind === "image" ? value.dataUrl : null
  );
  const [uploadData, setUploadData] = useState<string | null>(null);
  const [camData, setCamData] = useState<string | null>(null);

  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const camCanvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    setCamData(null);
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      // camera permission denied
    }
  }, [stopCamera]);

  useEffect(() => {
    if (tab === "camera") void startCamera();
    if (tab !== "camera") stopCamera();
  }, [tab, startCamera, stopCamera]);

  useEffect(
    () => () => {
      stopCamera();
    },
    [stopCamera]
  );

  const initDraw = () => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = 460 * dpr;
    canvas.height = 170 * dpr;
    canvas.style.width = "460px";
    canvas.style.height = "170px";
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 460, 170);
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  };

  useEffect(() => {
    if (tab === "draw") {
      requestAnimationFrame(() => {
        initDraw();
        if (drawData) {
          const canvas = drawCanvasRef.current;
          const img = new Image();
          img.onload = () => {
            if (!canvas) return;
            const ctx = canvas.getContext("2d");
            if (!ctx) return;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          };
          img.src = drawData;
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const drawPoint = (e: React.PointerEvent) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (drawingRef.current && lastPtRef.current) {
      ctx.beginPath();
      ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    lastPtRef.current = { x, y };
  };

  const snapshotDraw = () => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return null;
    return canvas.toDataURL("image/png");
  };

  const snapshotCamera = () => {
    const video = videoRef.current;
    const canvas = camCanvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setCamData(canvas.toDataURL("image/png"));
  };

  const handleUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1000;
        const maxH = 400;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        if (img.width > maxW || img.height > maxH) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);
        setUploadData(canvas.toDataURL("image/png"));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const apply = () => {
    if (tab === "type") {
      onApply({ kind: "text", text: typed.trim() });
    } else if (tab === "draw") {
      onApply({ kind: "image", dataUrl: snapshotDraw() ?? drawData ?? "" });
    } else if (tab === "upload") {
      onApply({ kind: "image", dataUrl: uploadData ?? "" });
    } else {
      onApply({ kind: "image", dataUrl: camData ?? "" });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="pdf-tools-panel w-full max-w-lg rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold text-foreground">Sign {field?.name ?? "field"}</h3>
        </div>
        <div className="mb-4 flex gap-1.5">
          {(
            [
              { id: "type", label: "Type" },
              { id: "draw", label: "Draw" },
              { id: "upload", label: "Upload" },
              { id: "camera", label: "Camera" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
              }}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                tab === t.id ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
            </button>
          ))}
          <span className="ms-1 hidden items-center text-xs text-muted-foreground sm:flex">{field?.page}</span>
        </div>

        {tab === "type" && (
          <input
            autoFocus
            type="text"
            value={typed}
            onChange={(e) => setTyped(sanitizeText(e.target.value))}
            placeholder="Type your signature"
            className="w-full rounded-md border border-input bg-white px-3 py-2 text-2xl italic"
            style={{ fontFamily: "cursive" }}
          />
        )}
        {tab === "draw" && (
          <div
            className="overflow-hidden rounded-md border border-input bg-white"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              drawingRef.current = true;
              lastPtRef.current = null;
              drawPoint(e);
            }}
            onPointerMove={(e) => {
              if (drawingRef.current) drawPoint(e);
            }}
            onPointerUp={() => {
              drawingRef.current = false;
            }}
          >
            <canvas ref={drawCanvasRef} className="block" style={{ touchAction: "none" }} />
          </div>
        )}
        {tab === "upload" && (
          <div className="space-y-3">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border py-6 text-sm text-muted-foreground transition-colors hover:border-accent hover:text-foreground">
              <Upload className="h-4 w-4" />
              Choose a signature image
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUpload(f);
                }}
              />
            </label>
            {uploadData && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={uploadData} alt="Signature preview" className="mx-auto max-h-40 rounded-md border border-border bg-white object-contain" />
            )}
          </div>
        )}
        {tab === "camera" && (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-md border border-input bg-black">
              <video ref={videoRef} playsInline muted className="block max-h-60 w-full object-contain" />
            </div>
            {camData ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={camData} alt="Captured signature" className="mx-auto max-h-40 rounded-md border border-border bg-white object-contain" />
            ) : (
              <Button type="button" variant="outline" className="w-full" onClick={snapshotCamera}>
                <Camera className="h-4 w-4" />
                Capture
              </Button>
            )}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between">
          <Button type="button" variant="ghost" onClick={onClear}>
            Clear signature
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={apply}
              disabled={tab === "type" ? !typed.trim() : tab === "upload" ? !uploadData : tab === "camera" ? !camData : !drawData}
            >
              Apply signature
            </Button>
          </div>
        </div>
        <canvas ref={camCanvasRef} className="hidden" />
      </div>
    </div>
  );
}