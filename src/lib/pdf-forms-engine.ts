import {
  PDFCheckBox,
  PDFContentStream,
  PDFDocument,
  PDFDropdown,
  PDFName,
  PDFOptionList,
  PDFRadioGroup,
  PDFSignature,
  PDFTextField,
  PDFAcroSignature,
  PDFWidgetAnnotation,
  AnnotationFlags,
  TextAlignment,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  setLineWidth,
  setStrokingRgbColor,
  stroke,
  StandardFonts,
  PDFRef,
  type PDFDict,
  type PDFFont,
  type PDFForm,
  type PDFPage,
} from "pdf-lib";

const workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export type FormFieldKind = "text" | "textarea" | "checkbox" | "radio" | "dropdown" | "signature";

export type FontFamily = "helvetica" | "times" | "courier";
export type TextAlign = "left" | "center" | "right";

export interface PdfRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FormField {
  id: string;
  kind: FormFieldKind;
  name: string;
  page: number;
  rect: PdfRect;
  options: string[];
  radioValue?: string;
  required: boolean;
  maxLength?: number;
  imported: boolean;
  font: FontFamily;
  fontSize: number;
  fontSizeAuto: boolean;
  align: TextAlign;
  borderColor: string;
  textColor: string;
  comb: boolean;
  multiSelect: boolean;
}

export interface DetectedFont {
  display: string;
  family: FontFamily;
}

export type SignatureValue =
  | { kind: "text"; text: string }
  | { kind: "image"; dataUrl: string };

export type FieldValue = string | boolean | SignatureValue;
export type FieldValues = Record<string, FieldValue>;

export interface FormAnnotation {
  id: string;
  kind: "whiteout" | "label";
  page: number;
  rect: PdfRect;
  text: string;
  font: FontFamily;
  fontSize: number;
  textColor: string;
}

export interface FormLayout {
  page: RenderedFormPage;
  cssRect: { x: number; y: number; width: number; height: number };
}

export interface FormViewport {
  scale: number;
  rotation: number;
  width: number;
  height: number;
  convertToPdfPoint(x: number, y: number): [number, number];
  convertToViewportPoint(x: number, y: number): [number, number];
}

export interface RenderedFormPage {
  index: number;
  imgUrl: string;
  cssWidth: number;
  cssHeight: number;
  viewport: FormViewport;
}

export type BlankPageSize = "a4" | "letter";
export type BlankOrientation = "portrait" | "landscape";

const PAGE_SIZES: Record<BlankPageSize, Record<BlankOrientation, [number, number]>> = {
  a4: { portrait: [595.28, 841.89], landscape: [841.89, 595.28] },
  letter: { portrait: [612, 792], landscape: [792, 612] },
};

const REQUIRE_BIT = 1 << 1;

const FIELD_BORDER = { variant: rgb(0.45, 0.45, 0.45), width: 1 };

export function standardFontOf(key: FontFamily): StandardFonts {
  return key === "times"
    ? StandardFonts.TimesRoman
    : key === "courier"
      ? StandardFonts.Courier
      : StandardFonts.Helvetica;
}

export function guessFontFamily(name: string): FontFamily {
  const n = name.toLowerCase();
  if (/courier|mono|consolas|courier new|liberation mon/i.test(n)) return "courier";
  if (/serif|times|georgia|garamond|rom|mntsb|bmb|tiro|liberation serif/i.test(n)) return "times";
  return "helvetica";
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | undefined {
  if (!hex || hex === "transparent") return undefined;
  const h = hex.replace("#", "");
  if (h.length !== 6) return undefined;
  const num = parseInt(h, 16);
  if (Number.isNaN(num)) return undefined;
  return { r: ((num >> 16) & 255) / 255, g: ((num >> 8) & 255) / 255, b: (num & 255) / 255 };
}

export function createBlankPdf(
  pages: number,
  size: BlankPageSize = "a4",
  orientation: BlankOrientation = "portrait"
): Promise<Uint8Array> {
  const { width, height } = { width: PAGE_SIZES[size][orientation][0], height: PAGE_SIZES[size][orientation][1] };
  return PDFDocument.create().then(async (doc) => {
    for (let i = 0; i < pages; i++) {
      const page = doc.addPage([width, height]);
      page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(1, 1, 1) });
    }
    return doc.save({ useObjectStreams: false });
  });
}

export function newField(
  kind: FormFieldKind,
  page: number,
  rect: PdfRect,
  name: string,
  options: { font?: FontFamily; radioValue?: string; imported?: boolean } = {}
): FormField {
  return {
    id: `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    name,
    page,
    rect,
    options: kind === "dropdown" ? ["Option 1"] : [],
    radioValue: options.radioValue,
    required: false,
    maxLength: undefined,
    imported: options.imported ?? false,
    font: options.font ?? "helvetica",
    fontSize: 12,
    fontSizeAuto: false,
    align: "left",
    borderColor: "#737373",
    textColor: "#000000",
    comb: false,
    multiSelect: false,
  };
}

export async function renderFormPages(
  bytes: Uint8Array,
  targetWidth = 720
): Promise<RenderedFormPage[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
  const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  try {
    const pages: RenderedFormPage[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const scale = targetWidth / base.width;
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not supported");
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      pages.push({
        index: i,
        imgUrl: canvas.toDataURL("image/jpeg", 0.92),
        cssWidth: canvas.width,
        cssHeight: canvas.height,
        viewport: viewport as unknown as FormViewport,
      });
    }
    return pages;
  } finally {
    await loadingTask.destroy();
  }
}

export async function detectFonts(bytes: Uint8Array): Promise<DetectedFont[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
  const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const found = new Map<string, string>();
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      for (const item of tc.items as { fontName?: string }[]) {
        if (!item.fontName) continue;
        let name = item.fontName.replace(/_t0$|_t0/g, "").replace(/_/g, " ");
        try {
          const fontObj = page.commonObjs.get(item.fontName);
          if (fontObj && (fontObj as { name?: string; fallbackName?: string; fontName?: string }).name) {
            const f = fontObj as { name?: string; fallbackName?: string; fontName?: string };
            name = f.name ?? f.fallbackName ?? name;
          }
        } catch {
          // keep name
        }
        found.set(name, name);
      }
    }
  } catch {
    // no text layer
  } finally {
    await loadingTask.destroy();
  }
  return Array.from(found.values()).map((display) => ({
    display,
    family: guessFontFamily(display),
  }));
}

export function rectToCss(viewport: FormViewport, r: PdfRect): { x: number; y: number; width: number; height: number } {
  const [x0, y0] = viewport.convertToViewportPoint(r.x, r.y);
  const [x1, y1] = viewport.convertToViewportPoint(r.x + r.width, r.y + r.height);
  return {
    x: x0,
    y: y0,
    width: x1 - x0,
    height: y1 - y0,
  };
}

export function cssToRect(viewport: FormViewport, c: { x: number; y: number; width: number; height: number }): PdfRect {
  const [x, y] = viewport.convertToPdfPoint(c.x, c.y);
  const [x2, y2] = viewport.convertToPdfPoint(c.x + c.width, c.y + c.height);
  return {
    x,
    y,
    width: x2 - x,
    height: y - y2,
  };
}

export function defaultFieldSize(kind: FormFieldKind): { width: number; height: number } {
  switch (kind) {
    case "checkbox":
    case "radio":
      return { width: 16, height: 16 };
    case "textarea":
      return { width: 180, height: 70 };
    case "signature":
      return { width: 170, height: 42 };
    default:
      return { width: 170, height: 24 };
  }
}

export async function importExistingFields(bytes: Uint8Array): Promise<{ fields: FormField[]; initialValues: FieldValues }> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const fields: FormField[] = [];
  const initialValues: FieldValues = {};
  let idCounter = 0;
  const nextId = () => `imported-${++idCounter}`;

  const getPageIndex = (widget: PDFWidgetAnnotation) => {
    const pageRef = widget.P();
    const idx = doc.getPages().findIndex((p) => p.ref === pageRef);
    return idx;
  };

  const rectOf = (widget: PDFWidgetAnnotation) => {
    const r = widget.getRectangle();
    if (typeof r.x !== "number" || r.width <= 0) return null;
    return r;
  };

  const addImported = (
    kind: FormFieldKind,
    name: string,
    page: number,
    rect: PdfRect,
    options: string[],
    radioValue: string | undefined,
    required: boolean,
    maxLength: number | undefined,
    initial: FieldValue
  ) => {
    const id = nextId();
    fields.push(newField(kind, page + 1, rect, name, { radioValue, imported: true }));
    const f = fields[fields.length - 1];
    f.required = required;
    f.maxLength = maxLength;
    f.options = options;
    initialValues[id] = initial;
  };

  try {
    const form = doc.getForm();
    for (const field of form.getFields()) {
      const name = field.getName();
      if (!name) continue;
      const widgets = field.acroField.getWidgets();
      if (widgets.length === 0) continue;

      if (field instanceof PDFTextField) {
        const isMulti = field.isMultiline();
        const required = (field.acroField.getFlags() & REQUIRE_BIT) !== 0;
        const maxLength = field.getMaxLength();
        const initial = field.getText() ?? "";
        for (let i = 0; i < widgets.length; i++) {
          const pageIdx = getPageIndex(widgets[i]);
          if (pageIdx === -1) continue;
          const rect = rectOf(widgets[i]);
          if (!rect) continue;
          addImported(isMulti ? "textarea" : "text", name, pageIdx, rect, [], undefined, required, maxLength, i === 0 ? initial : "");
        }
      } else if (field instanceof PDFCheckBox) {
        const required = (field.acroField.getFlags() & REQUIRE_BIT) !== 0;
        const initial = field.isChecked();
        for (const widget of widgets) {
          const pageIdx = getPageIndex(widget);
          if (pageIdx === -1) continue;
          const rect = rectOf(widget);
          if (!rect) continue;
          addImported("checkbox", name, pageIdx, rect, [], undefined, required, undefined, initial);
        }
      } else if (field instanceof PDFRadioGroup) {
        const options = field.getOptions();
        const selected = field.getSelected();
        for (let i = 0; i < widgets.length; i++) {
          const pageIdx = getPageIndex(widgets[i]);
          if (pageIdx === -1) continue;
          const rect = rectOf(widgets[i]);
          if (!rect) continue;
          const option = options.length > 0 ? options[i % options.length] : `Option ${i + 1}`;
          addImported("radio", name, pageIdx, rect, options, option, false, undefined, selected === option);
        }
      } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
        const options = field.getOptions();
        const selected = field.getSelected()[0] ?? "";
        const required = (field.acroField.getFlags() & REQUIRE_BIT) !== 0;
        for (const widget of widgets) {
          const pageIdx = getPageIndex(widget);
          if (pageIdx === -1) continue;
          const rect = rectOf(widget);
          if (!rect) continue;
          addImported("dropdown", name, pageIdx, rect, options, undefined, required, undefined, selected);
        }
      }
    }
  } catch {
    // no fields present
  }

  return { fields, initialValues };
}

function assertRequired(field: { acroField: { setFlag(bit: number): void } }) {
  field.acroField.setFlag(REQUIRE_BIT);
}

function borderOpts(field: FormField, font: PDFFont, geometry: { x: number; y: number; width: number; height: number }) {
  const color = hexToRgb(field.borderColor);
  return {
    ...geometry,
    font,
    borderColor: color ? rgb(color.r, color.g, color.b) : undefined,
    borderWidth: color ? FIELD_BORDER.width : 0,
    backgroundColor: rgb(1, 1, 1),
  };
}

function styleTextWidget(field: FormField, tf: PDFTextField, font: PDFFont) {
  const widgets = tf.acroField.getWidgets();
  const widget = widgets[0];
  if (field.maxLength) tf.setMaxLength(field.maxLength);
  if (field.comb && field.maxLength) tf.enableCombing();
  if (field.kind === "textarea") tf.enableMultiline();
  if (field.align === "center") tf.setAlignment(TextAlignment.Center);
  else if (field.align === "right") tf.setAlignment(TextAlignment.Right);
  else tf.setAlignment(TextAlignment.Left);
  if (!field.fontSizeAuto) tf.setFontSize(field.fontSize);
  const textColor = hexToRgb(field.textColor);
  if (textColor && widget) {
    const da = widget.getDefaultAppearance() ?? "";
    widget.setDefaultAppearance(`${da} ${textColor.r} ${textColor.g} ${textColor.b} rg`);
  }
}

function createSignatureField(doc: PDFDocument, form: PDFForm, name: string, page: PDFPage, rect: PdfRect): PDFSignature {
  const context = doc.context;
  const dict = context.obj({ FT: "Sig", Kids: [] }) as PDFDict;
  const ref = context.register(dict);
  const acro = PDFAcroSignature.fromDict(dict, ref);
  acro.setPartialName(name);
  form.acroForm.addField(acro.ref);

  const widget = PDFWidgetAnnotation.create(context, acro.ref);
  const border = hexToRgb("#737373") ?? { r: 0.45, g: 0.45, b: 0.45 };
  widget.setRectangle(rect);
  widget.setP(page.ref);
  widget.setFlagTo(AnnotationFlags.Print, true);
  widget.setFlagTo(AnnotationFlags.Hidden, false);
  widget.setFlagTo(AnnotationFlags.Invisible, false);

  const widgetRef = context.register(widget.dict);
  acro.addWidget(widgetRef);
  page.node.addAnnot(widgetRef);

  const appearanceDict = context.obj({}) as PDFDict;
  const inner = Math.max(rect.width - 2, 2);
  const stream = PDFContentStream.of(appearanceDict, [
    pushGraphicsState(),
    setLineWidth(1),
    setStrokingRgbColor(border.r, border.g, border.b),
    rectangle(0.5, 0.5, inner, Math.max(rect.height - 1, 2)),
    stroke(),
    popGraphicsState(),
  ]);
  widget.setNormalAppearance(context.register(stream));

  return PDFSignature.of(acro, acro.ref, doc);
}

function createFieldInDoc(
  doc: PDFDocument,
  form: PDFForm,
  field: FormField,
  font: PDFFont,
  radioGroups: Map<string, PDFRadioGroup>,
  uniqueName: (base: string) => string
) {
  const page = doc.getPage(field.page - 1);
  const geom = { x: field.rect.x, y: field.rect.y, width: field.rect.width, height: field.rect.height };
  const opts = borderOpts(field, font, geom);

  switch (field.kind) {
    case "text":
    case "textarea": {
      const tf = form.createTextField(uniqueName(field.name));
      tf.addToPage(page, opts);
      styleTextWidget(field, tf, font);
      if (field.required) assertRequired(tf);
      break;
    }
    case "checkbox": {
      const cb = form.createCheckBox(uniqueName(field.name));
      cb.addToPage(page, opts);
      if (field.required) assertRequired(cb);
      break;
    }
    case "radio": {
      const group = radioGroups.get(field.name);
      if (!group) break;
      const value = field.radioValue || "Option 1";
      group.addOptionToPage(value, page, opts);
      break;
    }
    case "dropdown": {
      const options = field.options.length > 0 ? field.options : ["Option 1"];
      if (field.multiSelect) {
        const opt = form.createOptionList(uniqueName(field.name));
        opt.addOptions(options);
        opt.addToPage(page, opts);
        if (field.required) assertRequired(opt);
      } else {
        const dd = form.createDropdown(uniqueName(field.name));
        dd.addOptions(options);
        dd.select(options[0]);
        dd.addToPage(page, opts);
        if (field.required) assertRequired(dd);
      }
      break;
    }
    case "signature": {
      createSignatureField(doc, form, uniqueName(field.name), page, field.rect);
      break;
    }
  }
}

function makeUniqueNamer() {
  const used = new Set<string>();
  return (base: string) => {
    const clean = base.trim() || "Field";
    let candidate = clean;
    let i = 1;
    while (used.has(candidate)) {
      candidate = `${clean}_${i}`;
      i++;
    }
    used.add(candidate);
    return candidate;
  };
}

function radioGroupFor(fields: FormField[], form: PDFForm, uniqueName: (s: string) => string) {
  const groups = new Map<string, PDFRadioGroup>();
  const sources = fields.filter((f) => f.kind === "radio" && !f.imported);
  for (const radioName of new Set(sources.map((f) => f.name))) {
    groups.set(radioName, form.createRadioGroup(uniqueName(radioName)));
  }
  return groups;
}

function drawAnnotations(doc: PDFDocument, annotations: FormAnnotation[], font: PDFFont) {
  for (const anno of annotations) {
    const page = doc.getPage(anno.page - 1);
    if (anno.kind === "whiteout") {
      page.drawRectangle({
        x: anno.rect.x,
        y: anno.rect.y,
        width: anno.rect.width,
        height: anno.rect.height,
        color: rgb(1, 1, 1),
        borderWidth: 0,
      });
    } else {
      const textColor = hexToRgb(anno.textColor) ?? { r: 0, g: 0, b: 0 };
      page.drawText(anno.text, {
        x: anno.rect.x + 2,
        y: anno.rect.y + Math.min(anno.rect.height * 0.7, anno.fontSize),
        size: anno.fontSize,
        font,
        color: rgb(textColor.r, textColor.g, textColor.b),
      });
    }
  }
}

export interface BuildOptions {
  annotations?: FormAnnotation[];
  tabOrder?: string[];
}

export async function buildFillablePdf(bytes: Uint8Array, fields: FormField[], opts: BuildOptions = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const uniqueName = makeUniqueNamer();
  const groups = radioGroupFor(fields, form, uniqueName);

  for (const f of fields) {
    if (f.imported) continue;
    createFieldInDoc(doc, form, f, font, groups, uniqueName);
  }

  if (opts.annotations?.length) drawAnnotations(doc, opts.annotations, font);
  if (opts.tabOrder?.length) applyTabOrder(doc, opts.tabOrder, fields);

  return doc.save({ useObjectStreams: false });
}

function widgetRefFor(page: PDFPage, widget: PDFWidgetAnnotation): PDFRef | undefined {
  try {
    const annots = page.node.Annots();
    if (!annots) return undefined;
    for (const entry of annots.asArray()) {
      if (!(entry instanceof PDFRef)) continue;
      const candidate = page.doc.context.lookup(entry);
      if (candidate === widget.dict) return entry;
    }
  } catch {
    // best effort
  }
  return undefined;
}

function applyTabOrder(doc: PDFDocument, tabOrder: string[], fields: FormField[]) {
  const byPage = new Map<number, string[]>();
  for (const id of tabOrder) {
    const field = fields.find((f) => f.id === id);
    if (!field) continue;
    const list = byPage.get(field.page) ?? [];
    list.push(field.name);
    byPage.set(field.page, list);
  }
  try {
    const form = doc.getForm();
    for (const [pageNum, names] of byPage) {
      const page = doc.getPage(pageNum - 1);
      const refs: PDFRef[] = [];
      for (const name of names) {
        let field;
        try {
          field = form.getField(name);
        } catch {
          continue;
        }
        for (const widget of field.acroField.getWidgets()) {
          if (widget.P() === page.ref) {
            const ref = widgetRefFor(page, widget);
            if (ref && !refs.includes(ref)) refs.push(ref);
          }
        }
      }
      if (refs.length > 0) {
        page.node.set(PDFName.of("CO"), doc.context.obj(refs));
      }
    }
  } catch {
    // tab order is best-effort
  }
}

function fillFieldValue(form: PDFForm, field: FormField, value: FieldValue) {
  try {
    if (field.kind === "text" || field.kind === "textarea") {
      const tf = form.getTextField(field.name);
      if (tf && typeof value === "string") {
        try {
          tf.setText(value);
        } catch {
          // DA-less imported fields may reject tracing
        }
      }
    } else if (field.kind === "checkbox") {
      const cb = form.getCheckBox(field.name);
      if (cb) {
        if (value === true) cb.check();
        else cb.uncheck();
      }
    } else if (field.kind === "radio") {
      if (value === true) {
        const group = form.getRadioGroup(field.name);
        const option = field.radioValue || "Option 1";
        if (group && group.getOptions().includes(option)) group.select(option);
      }
    } else if (field.kind === "dropdown") {
      if (typeof value === "string" && value) {
        if (field.multiSelect) {
          const opt = form.getOptionList(field.name);
          if (opt && opt.getOptions().includes(value)) opt.select([value]);
        } else {
          const dd = form.getDropdown(field.name);
          if (dd && dd.getOptions().includes(value)) dd.select(value);
        }
      }
    }
  } catch {
    // skip unsettable field
  }
}

export interface FillOptions extends BuildOptions {
  flatten: boolean;
}

export async function buildFilledPdf(
  bytes: Uint8Array,
  fields: FormField[],
  values: FieldValues,
  opts: FillOptions
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const uniqueName = makeUniqueNamer();
  const groups = radioGroupFor(fields, form, uniqueName);

  for (const f of fields) {
    if (f.imported) continue;
    createFieldInDoc(doc, form, f, font, groups, uniqueName);
    fillFieldValue(form, f, values[f.id]);
  }

  for (const f of fields) {
    if (!f.imported) continue;
    fillFieldValue(form, f, values[f.id]);
  }

  if (opts.flatten) {
    form.flatten();
  }

  if (opts.annotations?.length) drawAnnotations(doc, opts.annotations, font);
  if (opts.flatten) await stampSignatures(doc, fields, values, font);

  return doc.save({ useObjectStreams: false });
}

function drawWrappedText(page: PDFPage, text: string, rect: PdfRect, font: PDFFont) {
  const size = Math.min(rect.height * 0.6, 11);
  const maxWidth = rect.width - 8;
  const words = text.split(/\s+/);
  let lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  lines = lines.slice(0, Math.max(1, Math.floor(rect.height / (size * 1.2))));
  const lineHeight = size * 1.2;
  const startY = rect.y + rect.height - lineHeight;
  const maxLines = Math.max(1, Math.floor(rect.height / lineHeight));
  for (let i = 0; i < lines.length && i < maxLines; i++) {
    page.drawText(lines[i], { x: rect.x + 4, y: startY - i * lineHeight, size, font, color: rgb(0, 0, 0) });
  }
}

async function stampSignatures(doc: PDFDocument, fields: FormField[], values: FieldValues, font: PDFFont) {
  for (const f of fields) {
    if (f.kind !== "signature") continue;
    const value = values[f.id];
    if (!value) continue;
    const page = doc.getPage(f.page - 1);
    if (typeof value === "string" && value.trim()) {
      drawWrappedText(page, (value as string).slice(0, 80), f.rect, font);
    } else if (typeof value === "object" && value.kind === "text" && value.text.trim()) {
      drawWrappedText(page, value.text.slice(0, 80), f.rect, font);
    } else if (typeof value === "object" && value.kind === "image") {
      try {
        const dataUrl = value.dataUrl;
        const comma = dataUrl.indexOf(",");
        const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const img = await doc.embedPng(bytes);
        const aspect = img.height / img.width;
        const targetW = f.rect.width - 6;
        const targetH = targetW * aspect;
        const scale = targetH > f.rect.height - 6 ? (f.rect.height - 6) / targetH : 1;
        const w = targetW * scale;
        const h = targetH * scale;
        page.drawImage(img, {
          x: f.rect.x + (f.rect.width - w) / 2,
          y: f.rect.y + (f.rect.height - h) / 2,
          width: w,
          height: h,
        });
      } catch {
        // image too complex to embed
      }
    }
  }
}

export function fieldLabel(kind: FormFieldKind): string {
  switch (kind) {
    case "text":
      return "Text field";
    case "textarea":
      return "Textarea";
    case "checkbox":
      return "Checkbox";
    case "radio":
      return "Radio";
    case "dropdown":
      return "Dropdown";
    case "signature":
      return "Signature box";
  }
}