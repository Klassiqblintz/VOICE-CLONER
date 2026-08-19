import imageCompression from "browser-image-compression";

export type OutputFormat = "original" | "image/jpeg" | "image/webp" | "image/png";

export const FORMAT_OPTIONS: Array<{ value: OutputFormat; label: string }> = [
  { value: "original", label: "Keep original" },
  { value: "image/jpeg", label: "JPEG" },
  { value: "image/webp", label: "WebP" },
  { value: "image/png", label: "PNG" },
];

export const MAX_DIM_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 0, label: "No resize" },
  { value: 1920, label: "Max 1920px" },
  { value: 1600, label: "Max 1600px" },
  { value: 1280, label: "Max 1280px" },
  { value: 1024, label: "Max 1024px" },
  { value: 800, label: "Max 800px" },
  { value: 512, label: "Max 512px" },
];

export interface CompressConfig {
  maxSizeMB: number;
  maxWidthOrHeight: number;
  format: OutputFormat;
  quality: number;
  keepResolution: boolean;
}

export const DEFAULT_CONFIG: CompressConfig = {
  maxSizeMB: 1,
  maxWidthOrHeight: 1920,
  format: "original",
  quality: 0.8,
  keepResolution: false,
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function savedPercent(original: number, compressed: number): number {
  if (!original) return 0;
  return Math.max(0, Math.round(((original - compressed) / original) * 100));
}

function outputExt(format: OutputFormat, originalName: string): string {
  if (format === "original") {
    const m = /\.([a-z0-9]+)$/i.exec(originalName);
    return m ? m[1].toLowerCase() : "img";
  }
  return format.split("/")[1];
}

export function outputFileName(originalName: string, format: OutputFormat): string {
  const base = originalName.replace(/\.[a-z0-9]+$/i, "") || "image";
  return `${base}-compressed.${outputExt(format, originalName)}`;
}

export async function compressFile(
  file: File,
  config: CompressConfig,
  onProgress?: (progress: number) => void
): Promise<File> {
  return imageCompression(file, {
    maxSizeMB: config.maxSizeMB,
    maxWidthOrHeight: config.keepResolution ? undefined : config.maxWidthOrHeight || undefined,
    fileType: config.format === "original" ? file.type : config.format,
    initialQuality: config.quality,
    alwaysKeepResolution: config.keepResolution,
    useWebWorker: false,
    onProgress,
  });
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function downloadAll(files: File[]): Promise<void> {
  for (const file of files) {
    downloadFile(file);
    await new Promise((r) => setTimeout(r, 300));
  }
}