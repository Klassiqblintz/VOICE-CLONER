import {
  PDFCheckBox,
  PDFContentStream,
  PDFDocument,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
  PDFSignature,
  PDFTextField,
  PDFAcroSignature,
  PDFWidgetAnnotation,
  AnnotationFlags,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  setLineWidth,
  setStrokingRgbColor,
  stroke,
  StandardFonts,
  type PDFDict,
  type PDFFont,
  type PDFForm,
  type PDFPage,
} from "pdf-lib";

const workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export type FormFieldKind = "text" | "textarea" | "checkbox" | "radio" | "dropdown" | "signature";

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
}

export type FieldValue = string | boolean;
export type FieldValues = Record<string, FieldValue>;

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

export interface FormLayout {
  page: RenderedFormPage;
  cssRect: { x: number; y: number; width: number; height: number };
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

  const getPageIndex = (widget: { P(): unknown }) => {
    const pageRef = widget.P();
    const idx = doc.getPages().findIndex((p) => p.ref === pageRef);
    return idx;
  };

  const rectOf = (widget: { getRectangle(): PdfRect }) => {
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
    fields.push({
      id,
      kind,
      name,
      page: page + 1,
      rect,
      options,
      radioValue,
      required,
      maxLength,
      imported: true,
    });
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
        const required = (field.acroField.getFlags() & (1 << 1)) !== 0;
        const maxLength = field.getMaxLength();
        const initial = field.getText() ?? "";
        for (let i = 0; i < widgets.length; i++) {
          const pageIdx = getPageIndex(widgets[i]);
          if (pageIdx === -1) continue;
          const rect = rectOf(widgets[i]);
          if (!rect) continue;
          addImported(
            isMulti ? "textarea" : "text",
            name,
            pageIdx,
            rect,
            [],
            undefined,
            required,
            maxLength,
            i === 0 ? initial : ""
          );
        }
      } else if (field instanceof PDFCheckBox) {
const required = (field.acroField.getFlags() & (1 << 1)) !== 0;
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
        const required = (field.acroField.getFlags() & (1 << 1)) !== 0;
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

const REQUIRED_BIT = 1 << 1;

function assertRequired(field: { acroField: { setFlag(bit: number): void } }) {
  field.acroField.setFlag(REQUIRED_BIT);
}

const FIELD_STYLE = {
  borderColor: rgb(0.45, 0.45, 0.45),
  borderWidth: 1,
  backgroundColor: rgb(1, 1, 1),
};

function createSignatureField(doc: PDFDocument, form: PDFForm, name: string, page: PDFPage, rect: PdfRect): PDFSignature {
  const context = doc.context;
  const dict = context.obj({ FT: "Sig", Kids: [] }) as PDFDict;
  const ref = context.register(dict);
  const acro = PDFAcroSignature.fromDict(dict, ref);
  acro.setPartialName(name);
  form.acroForm.addField(acro.ref);

  const widget = PDFWidgetAnnotation.create(context, acro.ref);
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
    setStrokingRgbColor(0.45, 0.45, 0.45),
    rectangle(0.5, 0.5, inner, Math.max(rect.height - 1, 2)),
    stroke(),
    popGraphicsState(),
  ]);
  widget.setNormalAppearance(context.register(stream));

  return PDFSignature.of(acro, acro.ref, doc);
}

export async function buildFillablePdf(bytes: Uint8Array, fields: FormField[]): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const used = new Set<string>();

  const uniqueName = (base: string) => {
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

const radioSources = fields.filter((f) => f.kind === "radio" && !f.imported);
  const radioGroups = new Map<string, PDFRadioGroup>();
  for (const radioName of new Set(radioSources.map((f) => f.name))) {
    radioGroups.set(radioName, form.createRadioGroup(uniqueName(radioName)));
  }

  for (const f of fields) {
    if (f.imported) continue;
    const page = doc.getPage(f.page - 1);
    const opts = {
      x: f.rect.x,
      y: f.rect.y,
      width: f.rect.width,
      height: f.rect.height,
      borderColor: FIELD_STYLE.borderColor,
      borderWidth: FIELD_STYLE.borderWidth,
      backgroundColor: FIELD_STYLE.backgroundColor,
      font,
    };

    switch (f.kind) {
      case "text":
      case "textarea": {
        const tf = form.createTextField(uniqueName(f.name));
        tf.addToPage(page, opts);
        tf.setFontSize(11);
        if (f.maxLength) tf.setMaxLength(f.maxLength);
        if (f.kind === "textarea") tf.enableMultiline();
        if (f.required) assertRequired(tf);
        break;
      }
      case "checkbox": {
        const cb = form.createCheckBox(uniqueName(f.name));
        cb.addToPage(page, opts);
        if (f.required) assertRequired(cb);
        break;
      }
      case "dropdown": {
        const dd = form.createDropdown(uniqueName(f.name));
        const options = f.options.length > 0 ? f.options : ["Option 1"];
        dd.addOptions(options);
        dd.select(options[0]);
        dd.addToPage(page, opts);
        if (f.required) assertRequired(dd);
        break;
      }
      case "radio": {
        const group = radioGroups.get(f.name);
        if (!group) break;
        const value = f.radioValue || "Option 1";
        group.addOptionToPage(value, page, {
          x: f.rect.x,
          y: f.rect.y,
          width: f.rect.width,
          height: f.rect.height,
          borderColor: FIELD_STYLE.borderColor,
          borderWidth: FIELD_STYLE.borderWidth,
          backgroundColor: FIELD_STYLE.backgroundColor,
        });
        break;
      }
      case "signature": {
        createSignatureField(doc, form, uniqueName(f.name), page, f.rect);
        break;
      }
    }
  }

  return doc.save({ useObjectStreams: false });
}
export async function buildFilledPdf(
  bytes: Uint8Array,
  fields: FormField[],
  values: FieldValues,
  opts: { flatten: boolean }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const used = new Set<string>();

  const uniqueName = (base: string) => {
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

const radioSources = fields.filter((f) => f.kind === "radio" && !f.imported);
  const radioGroups = new Map<string, PDFRadioGroup>();
  for (const radioName of new Set(radioSources.map((f) => f.name))) {
    radioGroups.set(radioName, form.createRadioGroup(uniqueName(radioName)));
  }

  for (const f of fields) {
    if (f.imported) continue;
    const page = doc.getPage(f.page - 1);
    const opts = {
      x: f.rect.x,
      y: f.rect.y,
      width: f.rect.width,
      height: f.rect.height,
      borderColor: FIELD_STYLE.borderColor,
      borderWidth: FIELD_STYLE.borderWidth,
      backgroundColor: FIELD_STYLE.backgroundColor,
      font,
    };

    switch (f.kind) {
      case "text":
      case "textarea": {
        const tf = form.createTextField(uniqueName(f.name));
        tf.addToPage(page, opts);
        tf.setFontSize(11);
        if (f.maxLength) tf.setMaxLength(f.maxLength);
        if (f.kind === "textarea") tf.enableMultiline();
        if (f.required) assertRequired(tf);
        break;
      }
      case "checkbox": {
        const cb = form.createCheckBox(uniqueName(f.name));
        cb.addToPage(page, opts);
        if (f.required) assertRequired(cb);
        break;
      }
      case "dropdown": {
        const dd = form.createDropdown(uniqueName(f.name));
        const options = f.options.length > 0 ? f.options : ["Option 1"];
        dd.addOptions(options);
        dd.select(options[0]);
        dd.addToPage(page, opts);
        if (f.required) assertRequired(dd);
        break;
      }
      case "radio": {
        const group = radioGroups.get(f.name);
        if (!group) break;
        const value = f.radioValue || "Option 1";
        group.addOptionToPage(value, page, {
          x: f.rect.x,
          y: f.rect.y,
          width: f.rect.width,
          height: f.rect.height,
          borderColor: FIELD_STYLE.borderColor,
          borderWidth: FIELD_STYLE.borderWidth,
          backgroundColor: FIELD_STYLE.backgroundColor,
        });
        break;
      }
      case "signature": {
        createSignatureField(doc, form, uniqueName(f.name), page, f.rect);
        break;
      }
    }
  }

  const textFields = new Map<string, PDFTextField>();
  const checkboxes = new Map<string, PDFCheckBox>();
  const dropdowns = new Map<string, PDFDropdown>();
  const radioFields = new Map<string, PDFRadioGroup>();

  for (const f of fields) {
    if (!f.imported) continue;
    try {
      switch (f.kind) {
        case "text":
        case "textarea":
          textFields.set(f.id, form.getTextField(f.name));
          break;
        case "checkbox":
          checkboxes.set(f.id, form.getCheckBox(f.name));
          break;
        case "dropdown":
          dropdowns.set(f.id, form.getDropdown(f.name));
          break;
        case "radio": {
          const group = radioFields.get(f.name) ?? form.getRadioGroup(f.name);
          radioFields.set(f.name, group);
          break;
        }
      }
    } catch {
      // ignore unresolvable imported fields
    }
  }

  for (const f of fields) {
    const value = values[f.id];
    if (value === undefined || value === "") continue;
    try {
if (f.kind === "text" || f.kind === "textarea") {
        const tf = f.imported ? textFields.get(f.id) : form.getTextField(f.name);
        if (tf) {
          tf.setText(typeof value === "string" ? value : String(value));
        }
      } else if (f.kind === "checkbox") {
        const cb = f.imported ? checkboxes.get(f.id) : form.getCheckBox(f.name);
        if (cb) {
          if (value === true) cb.check();
          else cb.uncheck();
        }
      } else if (f.kind === "dropdown") {
        const dd = f.imported ? dropdowns.get(f.id) : form.getDropdown(f.name);
        if (dd && typeof value === "string" && dd.getOptions().includes(value)) {
          dd.select(value);
        }
      } else if (f.kind === "radio") {
        if (value === true) {
          let group: PDFRadioGroup | undefined;
          if (f.imported) {
            group = radioFields.get(f.name);
          } else {
            group = radioGroups.get(f.name);
          }
          const option = f.radioValue || "Option 1";
          if (group && group.getOptions().includes(option)) {
            group.select(option);
          }
        }
      }
    } catch {
      // skip unsettable field
    }
  }

  if (opts.flatten) {
    form.flatten();
    for (const f of fields) {
      if (f.kind !== "signature") continue;
      const value = values[f.id];
      if (typeof value !== "string" || !value.trim()) continue;
      const page = doc.getPage(f.page - 1);
      const size = Math.min(f.rect.height * 0.6, 11);
      page.drawText(value.slice(0, 60), {
        x: f.rect.x + 4,
        y: f.rect.y + f.rect.height / 2 - size / 3,
        size,
        font,
        color: rgb(0, 0, 0),
      });
    }
  }

  return doc.save({ useObjectStreams: false });
}
