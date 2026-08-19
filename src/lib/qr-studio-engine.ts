import { makeQr, makeQrSvgString, makeQrWithLogoSvg, QrInputTooLongError, type EccLevel } from "qr-kit";
import { PDFDocument } from "pdf-lib";

export type { EccLevel };

export const ECC_OPTIONS: Array<{ value: EccLevel; label: string; hint: string }> = [
  { value: "L", label: "Low", hint: "~7% recovery, fits more data" },
  { value: "M", label: "Medium", hint: "~15% recovery, best for logos" },
];

export interface QrStyle {
  size: number;
  margin: number;
  fg: string;
  bg: string;
  rounded: boolean;
  logoDataUrl?: string;
  logoPadding: number;
}

export function buildQrSvg(value: string, style: QrStyle, eccLevel: EccLevel): string {
  const model = makeQr(value, { eccLevel });
  const base = { size: style.size, margin: style.margin, title: "QR Code" };
  if (style.logoDataUrl) {
    return makeQrWithLogoSvg(model, style.logoDataUrl, {
      ...base,
      fg: style.fg,
      bg: style.bg,
      logoPadding: style.logoPadding,
    });
  }
  return makeQrSvgString(model, {
    ...base,
    fg: style.fg,
    bg: style.bg,
    rounded: style.rounded,
  });
}

export function isInputTooLong(err: unknown): err is QrInputTooLongError {
  return err instanceof QrInputTooLongError;
}

export function getQrInfo(value: string, eccLevel: EccLevel): { version: number; size: number; bytes: number } {
  const model = makeQr(value, { eccLevel });
  return { version: model.version, size: model.size, bytes: new TextEncoder().encode(value).length };
}

export function svgStringToElement(svg: string): SVGSVGElement {
  const div = document.createElement("div");
  div.innerHTML = svg;
  const el = div.firstElementChild;
  if (!el || el.tagName.toLowerCase() !== "svg") {
    throw new Error("Failed to render QR code");
  }
  return el as SVGSVGElement;
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

async function svgToCanvas(svg: string, scale: number): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.decoding = "sync";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Failed to rasterize QR code"));
    img.src = svgToDataUrl(svg);
  });
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth * scale;
  canvas.height = img.naturalHeight * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function svgToPngBlob(svg: string, scale: number): Promise<Blob> {
  const canvas = await svgToCanvas(svg, scale);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("PNG export failed"));
    }, "image/png");
  });
}

export async function svgToJpegBlob(svg: string, scale: number, quality: number): Promise<Blob> {
  const canvas = await svgToCanvas(svg, scale);
  const tmp = document.createElement("canvas");
  tmp.width = canvas.width;
  tmp.height = canvas.height;
  const ctx = tmp.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, tmp.width, tmp.height);
  ctx.drawImage(canvas, 0, 0);
  return new Promise((resolve, reject) => {
    tmp.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("JPEG export failed"));
      },
      "image/jpeg",
      quality
    );
  });
}

export async function svgToPdfBlob(svg: string, title: string, url: string): Promise<Blob> {
  const png = await svgToPngBlob(svg, 3);
  const pdf = await PDFDocument.create();
  pdf.setTitle(title || "QR Code");
  pdf.setSubject(url);
  const pngBytes = new Uint8Array(await png.arrayBuffer());
  const image = await pdf.embedPng(pngBytes);
  const page = pdf.addPage([595.28, 841.89]);
  const maxW = 480;
  const maxH = 600;
  const scale = Math.min(1, maxW / image.width, maxH / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  page.drawImage(image, {
    x: (page.getWidth() - w) / 2,
    y: (page.getHeight() - h) / 2 + 40,
    width: w,
    height: h,
  });
  if (url) {
    page.drawText(url, {
      x: 40,
      y: 40,
      size: 12,
      maxWidth: page.getWidth() - 80,
    });
  }
  const bytes = await pdf.save();
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new Blob([buffer], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadSvg(svg: string, filename: string): void {
  downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), filename);
}