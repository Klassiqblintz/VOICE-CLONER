import { PDFDocument } from "pdf-lib";

const workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

async function getPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
  return pdfjs;
}

export interface PdfToImagesOptions {
  format: "png" | "jpeg";
  dpi: number;
  quality?: number;
}

export interface ConvertedImage {
  name: string;
  blob: Blob;
  previewUrl: string;
}

export async function pdfToImages(
  bytes: Uint8Array,
  opts: PdfToImagesOptions,
  onProgress?: (page: number, total: number) => void
): Promise<ConvertedImage[]> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const results: ConvertedImage[] = [];
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const scale = opts.dpi / 72;
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not supported");
      if (opts.format === "jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const mime = opts.format === "png" ? "image/png" : "image/jpeg";
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), mime, opts.quality ?? 0.92)
      );
      const name = `page-${String(i).padStart(3, "0")}.${opts.format === "png" ? "png" : "jpg"}`;
      results.push({ name, blob, previewUrl: URL.createObjectURL(blob) });
      onProgress?.(i, pdf.numPages);
    }
  } finally {
    await loadingTask.destroy();
  }
  return results;
}

export function releaseImageUrls(images: ConvertedImage[]): void {
  for (const img of images) {
    try {
      URL.revokeObjectURL(img.previewUrl);
    } catch {
      /* ignore */
    }
  }
}

export async function downloadImagesZip(images: ConvertedImage[], zipName: string): Promise<void> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (const img of images) {
    zip.file(img.name, img.blob);
  }
  const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export interface ImageInput {
  file: File;
  bytes: Uint8Array;
  type: "png" | "jpg";
  previewUrl: string;
}

export async function readImageInput(file: File): Promise<ImageInput> {
  const isPng = file.type === "image/png";
  const isJpg = file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name);
  if (isPng || isJpg) {
    const buf = await file.arrayBuffer();
    return { file, bytes: new Uint8Array(buf), type: isPng ? "png" : "jpg", previewUrl: URL.createObjectURL(file) };
  }
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
  );
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { file, bytes, type: "png", previewUrl: URL.createObjectURL(blob) };
}

export interface ImagesToPdfOptions {
  pageSize: "fit" | "a4" | "letter";
  orientation: "auto" | "portrait" | "landscape";
  marginPt: number;
}

export async function imagesToPdf(images: ImageInput[], opts: ImagesToPdfOptions): Promise<Uint8Array> {
  if (images.length === 0) throw new Error("No images provided");
  const out = await PDFDocument.create();
  for (const img of images) {
    const embedded = img.type === "png" ? await out.embedPng(img.bytes) : await out.embedJpg(img.bytes);
    const iw = embedded.width;
    const ih = embedded.height;
    if (opts.pageSize === "fit") {
      const m = opts.marginPt;
      const page = out.addPage([iw + m * 2, ih + m * 2]);
      page.drawImage(embedded, { x: m, y: m, width: iw, height: ih });
    } else {
      const [aW, aH] = opts.pageSize === "a4" ? [595.28, 841.89] : [612, 792];
      let pw = aW;
      let ph = aH;
      const landscape = opts.orientation === "landscape" || (opts.orientation === "auto" && iw > ih);
      if (landscape) [pw, ph] = [ph, pw];
      const page = out.addPage([pw, ph]);
      const availW = Math.max(1, pw - opts.marginPt * 2);
      const availH = Math.max(1, ph - opts.marginPt * 2);
      const scale = Math.min(availW / iw, availH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      page.drawImage(embedded, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
    }
  }
  return out.save();
}

interface TextLine {
  text: string;
  x: number;
  y: number;
  size: number;
  width: number;
}

interface PageText {
  lines: TextLine[];
  pageWidth: number;
  pageHeight: number;
}

async function extractPageTexts(bytes: Uint8Array, onProgress?: (page: number, total: number) => void): Promise<PageText[]> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const pagesOut: PageText[] = [];
  try {
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const rawLines: { x: number; y: number; h: number; parts: { str: string; x: number; w: number }[] }[] = [];
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const it = item as { str: string; transform: number[]; width: number; height: number };
        if (!it.str.trim()) continue;
        const x = it.transform[4];
        const y = it.transform[5];
        const h = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10;
        let line = rawLines.find((L) => Math.abs(L.y - y) <= h * 0.5);
        if (!line) {
          line = { x, y, h, parts: [] };
          rawLines.push(line);
        }
        line.parts.push({ str: it.str, x, w: it.width });
        line.h = Math.max(line.h, h);
      }
      const lines: TextLine[] = rawLines
        .map((L) => {
          L.parts.sort((a, b) => a.x - b.x);
          let text = "";
          let prevEnd: number | null = null;
          for (const part of L.parts) {
            if (prevEnd !== null && part.x - prevEnd > L.h * 0.22 && !/\s$/.test(text) && !/^\s/.test(part.str)) {
              text += " ";
            }
            text += part.str;
            prevEnd = part.x + part.w;
          }
          const minX = Math.min(...L.parts.map((q) => q.x));
          const maxX = Math.max(...L.parts.map((q) => q.x + q.w));
          return {
            text: text.replace(/\s+/g, " ").trim(),
            x: minX,
            y: L.y,
            size: L.h,
            width: maxX - minX,
          };
        })
        .filter((l) => l.text.length > 0)
        .sort((a, b) => b.y - a.y);
      pagesOut.push({ lines, pageWidth: viewport.width, pageHeight: viewport.height });
      onProgress?.(p, pdf.numPages);
    }
  } finally {
    await loadingTask.destroy();
  }
  return pagesOut;
}

function median(values: number[]): number {
  if (values.length === 0) return 10;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export async function pdfToDocxBytes(
  bytes: Uint8Array,
  onProgress?: (page: number, total: number) => void
): Promise<Blob> {
  const pages = await extractPageTexts(bytes, onProgress);
  if (pages.every((p) => p.lines.length === 0)) {
    throw new Error("No selectable text found. This PDF appears to be scanned images — use PDF to Images instead.");
  }

  const { Document, Packer, Paragraph, TextRun, AlignmentType, PageBreak, HeadingLevel } = await import("docx");
  const allSizes = pages.flatMap((p) => p.lines.map((l) => l.size));
  const bodySize = median(allSizes);

  const paragraphs: import("docx").Paragraph[] = [];

  pages.forEach((pg, pageIdx) => {
    let prevBottom: number | null = null;
    pg.lines.forEach((line) => {
      const halfPts = Math.max(4, Math.round(line.size * 2));
      const isHeading = line.size >= bodySize * 1.35;
      const isSubheading = !isHeading && line.size >= bodySize * 1.15;
      const centered =
        Math.abs(line.x + line.width / 2 - pg.pageWidth / 2) < 24 && line.width < pg.pageWidth * 0.9;

      const heading = isHeading ? HeadingLevel.HEADING_1 : isSubheading ? HeadingLevel.HEADING_2 : undefined;
      const newParagraphSection = prevBottom !== null && prevBottom - line.y > bodySize * 0.9;

      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: line.text, size: heading ? undefined : halfPts, bold: isHeading })],
          heading,
          alignment: centered ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: { after: newParagraphSection ? 160 : 60 },
        })
      );
      prevBottom = line.y - line.size;
    });

    if (pageIdx < pages.length - 1) {
      paragraphs.push(new Paragraph({ children: [new PageBreak()] }));
    }
  });

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Calibri", size: Math.max(20, Math.round(bodySize * 2)) },
        },
      },
    },
    sections: [{ properties: {}, children: paragraphs }],
  });

  return Packer.toBlob(doc);
}

export function saveDocx(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
