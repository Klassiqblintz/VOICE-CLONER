export type Layout = "horizontal" | "vertical" | "grid";
export type SizingMode = "original" | "reduce" | "magnify" | "crop";
export type AspectRatio = "free" | "1:1" | "4:3" | "3:4" | "16:9" | "9:16" | "2:3" | "3:2";
export type ExportFormat = "png" | "jpeg" | "webp";

export interface CombinerImage {
  id: string;
  source: CanvasImageSource;
  width: number;
  height: number;
  name: string;
  rotate: number;
  flipH: boolean;
  flipV: boolean;
}

export interface CombinerOptions {
  layout: Layout;
  columns: number;
  spacing: number;
  borderWidth: number;
  borderColor: string;
  backgroundColor: string;
  transparent: boolean;
  radius: number;
  aspect: AspectRatio;
  sizing: SizingMode;
  maxPx: number;
}

export const DEFAULT_OPTIONS: CombinerOptions = {
  layout: "horizontal",
  columns: 2,
  spacing: 12,
  borderWidth: 0,
  borderColor: "#ffffff",
  backgroundColor: "#ffffff",
  transparent: false,
  radius: 0,
  aspect: "free",
  sizing: "original",
  maxPx: 8000,
};

export const ASPECT_RATIOS: Array<{ value: AspectRatio; label: string }> = [
  { value: "free", label: "Free" },
  { value: "1:1", label: "1:1" },
  { value: "4:3", label: "4:3" },
  { value: "3:4", label: "3:4" },
  { value: "16:9", label: "16:9" },
  { value: "9:16", label: "9:16" },
  { value: "3:2", label: "3:2" },
  { value: "2:3", label: "2:3" },
];

export const SIZING_OPTIONS: Array<{ value: SizingMode; label: string }> = [
  { value: "original", label: "Original" },
  { value: "reduce", label: "Reduce" },
  { value: "magnify", label: "Magnify" },
  { value: "crop", label: "Crop" },
];

export const FORMAT_OPTIONS: Array<{ value: ExportFormat; label: string }> = [
  { value: "png", label: "PNG" },
  { value: "jpeg", label: "JPG" },
  { value: "webp", label: "WebP" },
];

export const MAX_PX_OPTIONS = [512, 1024, 2048, 4096, 8000];

export function aspectToRatio(aspect: AspectRatio): number | null {
  if (aspect === "free") return null;
  const [w, h] = aspect.split(":").map(Number);
  return w / h;
}

export function mimeFor(format: ExportFormat): string {
  return format === "png" ? "image/png" : format === "jpeg" ? "image/jpeg" : "image/webp";
}

export function extFor(format: ExportFormat): string {
  return format === "jpeg" ? "jpg" : format;
}

export function effectiveDims(image: CombinerImage): { w: number; h: number } {
  const quarter = ((Math.round(image.rotate) % 360) + 360) % 360;
  return quarter % 180 === 0
    ? { w: image.width, h: image.height }
    : { w: image.height, h: image.width };
}

export interface CellLayout {
  x: number;
  y: number;
  w: number;
  h: number;
  contentW: number;
  contentH: number;
  image: CombinerImage;
}

export interface LayoutResult {
  width: number;
  height: number;
  cells: CellLayout[];
}

export function computeLayout(images: CombinerImage[], opts: CombinerOptions): LayoutResult {
  const n = images.length;
  if (n === 0) return { width: 0, height: 0, cells: [] };

  const b = opts.borderWidth;
  const gap = opts.spacing;
  const eff = images.map((img) => effectiveDims(img));

  const contentW: number[] = [];
  const contentH: number[] = [];
  const cellWArr: number[] = [];
  const cellHArr: number[] = [];

  if (opts.layout === "grid") {
    const cols = Math.min(Math.max(1, opts.columns), n);
    const ws = eff.map((e) => e.w);
    const hs = eff.map((e) => e.h);
    let uW: number;
    let uH: number;
    if (opts.sizing === "original") {
      uW = Math.max(...ws);
      uH = Math.max(...hs);
    } else if (opts.sizing === "reduce") {
      uW = Math.min(...ws);
      uH = Math.min(...hs);
    } else {
      uW = Math.max(...ws);
      uH = Math.max(...hs);
    }
    const cover = opts.sizing === "crop";
    for (let i = 0; i < n; i++) {
      const { w, h } = eff[i];
      if (opts.sizing === "original") {
        contentW.push(w);
        contentH.push(h);
      } else {
        const s = cover ? Math.max(uW / w, uH / h) : Math.min(uW / w, uH / h);
        contentW.push(w * s);
        contentH.push(h * s);
      }
      cellWArr.push(uW);
      cellHArr.push(uH);
    }
    const rows = Math.ceil(n / cols);
    const totalW = cols * (uW + 2 * b) + Math.max(0, cols - 1) * gap;
    const totalH = rows * (uH + 2 * b) + Math.max(0, rows - 1) * gap;
    const cells: CellLayout[] = [];
    for (let i = 0; i < n; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = col * (uW + 2 * b + gap) + b;
      const y = row * (uH + 2 * b + gap) + b;
      cells.push({
        x,
        y,
        w: uW,
        h: uH,
        contentW: contentW[i],
        contentH: contentH[i],
        image: images[i],
      });
    }
    return { width: totalW, height: totalH, cells };
  }

  const axis: "w" | "h" = opts.layout === "horizontal" ? "h" : "w";
  const cross: "w" | "h" = opts.layout === "horizontal" ? "w" : "h";
  const axisVals = eff.map((e) => e[axis]);

  if (opts.sizing === "crop") {
    const uAxis = Math.max(...axisVals);
    const uCross = Math.max(...eff.map((e) => e[cross]));
    for (let i = 0; i < n; i++) {
      const { w, h } = eff[i];
      const s = Math.max(
        uAxis / (axis === "h" ? h : w),
        uCross / (cross === "w" ? w : h)
      );
      contentW.push(w * s);
      contentH.push(h * s);
      cellWArr.push(cross === "w" ? uCross : uAxis);
      cellHArr.push(axis === "h" ? uAxis : uCross);
    }
  } else {
    let ref: number;
    if (opts.sizing === "original") ref = Math.max(...axisVals);
    else if (opts.sizing === "reduce") ref = Math.min(...axisVals);
    else ref = Math.max(...axisVals);
    for (let i = 0; i < n; i++) {
      const { w, h } = eff[i];
      if (opts.sizing === "original") {
        contentW.push(w);
        contentH.push(h);
      } else {
        const s = ref / (axis === "h" ? h : w);
        contentW.push(w * s);
        contentH.push(h * s);
      }
      cellWArr.push(contentW[i]);
      cellHArr.push(contentH[i]);
    }
  }

  const totalAlong =
    axis === "h" ? Math.max(...contentH) + 2 * b : Math.max(...contentW) + 2 * b;

  const cells: CellLayout[] = [];
  let cursor = b;
  for (let i = 0; i < n; i++) {
    const cw = cellWArr[i];
    const ch = cellHArr[i];
    let x: number;
    let y: number;
    if (axis === "h") {
      x = cursor;
      y = (totalAlong - ch) / 2;
      cursor += cw + (i < n - 1 ? 2 * b + gap : 0);
    } else {
      x = (totalAlong - cw) / 2;
      y = cursor;
      cursor += ch + (i < n - 1 ? 2 * b + gap : 0);
    }
    cells.push({ x, y, w: cw, h: ch, contentW: contentW[i], contentH: contentH[i], image: images[i] });
  }

  const width = axis === "h" ? cursor - (n > 1 ? gap : 0) + b : totalAlong;
  const height = axis === "h" ? totalAlong : cursor - (n > 1 ? gap : 0) + b;

  return { width, height, cells };
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) {
  const rr = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

function drawCell(ctx: CanvasRenderingContext2D, cell: CellLayout, opts: CombinerOptions) {
  const { image } = cell;
  const eff = effectiveDims(image);
  const scale = eff.w > 0 ? cell.contentW / eff.w : 1;
  const cx = cell.x + cell.w / 2;
  const cy = cell.y + cell.h / 2;

  ctx.save();
  roundedRectPath(ctx, cell.x, cell.y, cell.w, cell.h, opts.radius);
  ctx.clip();

  ctx.translate(cx, cy);
  const rad = (((Math.round(image.rotate) % 360) + 360) % 360) * (Math.PI / 180);
  ctx.rotate(rad);
  ctx.scale(image.flipH ? -1 : 1, image.flipV ? -1 : 1);
  const dw = image.width * scale;
  const dh = image.height * scale;
  ctx.drawImage(image.source, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  if (opts.borderWidth > 0) {
    ctx.save();
    roundedRectPath(ctx, cell.x, cell.y, cell.w, cell.h, opts.radius);
    ctx.strokeStyle = opts.borderColor;
    ctx.lineWidth = opts.borderWidth * 2;
    ctx.stroke();
    ctx.restore();
  }
}

export function drawLayout(ctx: CanvasRenderingContext2D, result: LayoutResult, opts: CombinerOptions) {
  if (!opts.transparent) {
    ctx.fillStyle = opts.backgroundColor;
    ctx.fillRect(0, 0, result.width, result.height);
  }
  for (const cell of result.cells) drawCell(ctx, cell, opts);
}

export function renderCombiner(
  canvas: HTMLCanvasElement,
  images: CombinerImage[],
  opts: CombinerOptions,
  maxEdge?: number
) {
  const result = computeLayout(images, opts);
  if (result.width <= 0 || result.height <= 0 || images.length === 0) {
    canvas.width = 0;
    canvas.height = 0;
    return;
  }
  const cap = maxEdge ?? opts.maxPx;
  const scale = Math.min(1, cap / Math.max(result.width, result.height));
  canvas.width = Math.max(1, Math.round(result.width * scale));
  canvas.height = Math.max(1, Math.round(result.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawLayout(ctx, result, opts);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export async function combineToBlob(
  images: CombinerImage[],
  opts: CombinerOptions,
  format: ExportFormat,
  quality: number
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  renderCombiner(canvas, images, opts, opts.maxPx);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not export the combined image"));
      },
      mimeFor(format),
      quality
    );
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image"));
    img.src = src;
  });
}

export async function decodeImageFile(file: File): Promise<CombinerImage> {
  let source: CanvasImageSource;
  let w: number;
  let h: number;
  try {
    const bitmap = await createImageBitmap(file);
    source = bitmap;
    w = bitmap.width;
    h = bitmap.height;
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      source = img;
      w = img.naturalWidth;
      h = img.naturalHeight;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return {
    id: crypto.randomUUID(),
    source,
    width: w,
    height: h,
    name: file.name,
    rotate: 0,
    flipH: false,
    flipV: false,
  };
}