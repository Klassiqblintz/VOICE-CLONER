import { removeBackground, preload, type Config, type ImageSource } from "@imgly/background-removal";

export interface BgRemoverConfig {
  model?: "isnet" | "isnet_fp16" | "isnet_quint8";
  device?: "cpu" | "gpu";
  outputFormat?: "image/png" | "image/jpeg" | "image/webp";
  outputQuality?: number;
  progress?: (key: string, current: number, total: number) => void;
}

export const MODEL_OPTIONS: Array<{ value: BgRemoverConfig["model"]; label: string; hint: string }> = [
  { value: "isnet", label: "isnet", hint: "Default, balanced quality/size (~40MB)" },
  { value: "isnet_fp16", label: "isnet_fp16", hint: "Higher quality, larger model (~80MB)" },
  { value: "isnet_quint8", label: "isnet_quint8", hint: "Quantized, fastest/smallest" },
];

export const DEVICE_OPTIONS = [
  { value: "gpu" as const, label: "GPU (WebGPU)", hint: "Best performance, requires WebGPU" },
  { value: "cpu" as const, label: "CPU (WASM)", hint: "Fallback, works everywhere" },
];

export const FORMAT_OPTIONS = [
  { value: "image/png", label: "PNG (transparent)" },
  { value: "image/webp", label: "WebP" },
  { value: "image/jpeg", label: "JPEG (no transparency)" },
];

let preloadPromise: Promise<void> | null = null;

export function preloadModel(config?: BgRemoverConfig): Promise<void> {
  if (preloadPromise) return preloadPromise;
  const cfg: Config = {
    model: config?.model ?? "isnet",
    device: config?.device ?? "gpu",
    debug: false,
    output: {
      format: config?.outputFormat ?? "image/png",
      quality: config?.outputQuality ?? 0.9,
    },
    progress: config?.progress,
  };
  preloadPromise = preload(cfg).then(() => {
    console.log("[bg-remover] Model preloaded");
  });
  return preloadPromise;
}

export async function removeBg(
  source: ImageSource,
  config?: BgRemoverConfig
): Promise<Blob> {
  await preloadModel(config);
  const cfg: Config = {
    model: config?.model ?? "isnet",
    device: config?.device ?? "gpu",
    debug: false,
    output: {
      format: config?.outputFormat ?? "image/png",
      quality: config?.outputQuality ?? 0.9,
    },
    progress: config?.progress,
  };
  return removeBackground(source, cfg);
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

export function imageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}