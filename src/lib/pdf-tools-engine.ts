import { PDFDocument, degrees, type PDFPage } from "pdf-lib";

export interface DocInput {
  bytes: Uint8Array;
  rotateAll: number;
}

export interface PageOp {
  pageIndex: number;
  rotate: number;
}

export async function readPdfBytes(file: File): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  return new Uint8Array(buf);
}

export async function getPageCount(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  return doc.getPageCount();
}

export async function mergePdfs(docs: DocInput[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const d of docs) {
    const src = await PDFDocument.load(d.bytes, { ignoreEncryption: true });
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((page, i) => {
      const angle = ((src.getPage(i).getRotation().angle + d.rotateAll) % 360 + 360) % 360;
      page.setRotation(degrees(angle));
    });
    pages.forEach((p) => out.addPage(p));
  }
  return out.save();
}

export async function buildPdf(bytes: Uint8Array, ops: PageOp[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  for (const op of ops) {
    const idx = op.pageIndex - 1;
    if (idx < 0 || idx >= src.getPageCount()) continue;
    const [page] = await out.copyPages(src, [idx]);
    const angle = ((src.getPage(idx).getRotation().angle + op.rotate) % 360 + 360) % 360;
    page.setRotation(degrees(angle));
    out.addPage(page);
  }
  return out.save();
}

export function applyRotation(page: PDFPage, degreesDelta: number): void {
  const angle = ((page.getRotation().angle + degreesDelta) % 360 + 360) % 360;
  page.setRotation(degrees(angle));
}

export async function splitPdfs(
  bytes: Uint8Array,
  ops: PageOp[]
): Promise<{ bytes: Uint8Array; name: string }[]> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const results: { bytes: Uint8Array; name: string }[] = [];
  for (const op of ops) {
    const idx = op.pageIndex - 1;
    if (idx < 0 || idx >= src.getPageCount()) continue;
    const out = await PDFDocument.create();
    const [page] = await out.copyPages(src, [idx]);
    const angle = ((src.getPage(idx).getRotation().angle + op.rotate) % 360 + 360) % 360;
    page.setRotation(degrees(angle));
    out.addPage(page);
    results.push({ bytes: await out.save(), name: `page-${String(op.pageIndex).padStart(3, "0")}.pdf` });
  }
  return results;
}

export function bytesToBlob(bytes: Uint8Array, mime: string): Blob {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new Blob([buffer], { type: mime });
}

export function saveBytes(bytes: Uint8Array, filename: string, mime: string): void {
  const url = URL.createObjectURL(bytesToBlob(bytes, mime));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function fileNameNoExt(name: string): string {
  return name.replace(/\.pdf$/i, "") || "document";
}