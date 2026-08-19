import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

export interface MediaConverterConfig {
  operation: "video-to-audio" | "trim" | "gif" | "extract-audio" | "convert";
  startTime?: number;
  endTime?: number;
  outputFormat?: "mp4" | "webm" | "mp3" | "wav" | "gif" | "aac";
  audioCodec?: "libmp3lame" | "pcm_s16le" | "aac";
  videoCodec?: "libx264" | "libvpx-vp9" | "copy";
  fps?: number;
  width?: number;
  height?: number;
}

export const OPERATIONS: Array<{ value: MediaConverterConfig["operation"]; label: string; description: string }> = [
  { value: "video-to-audio", label: "Video → Audio", description: "Extract audio from video (mp4/webm → mp3/wav)" },
  { value: "extract-audio", label: "Extract Audio", description: "Same as Video → Audio, keeps original audio codec when possible" },
  { value: "trim", label: "Trim Video/Audio", description: "Cut from start time to end time" },
  { value: "gif", label: "Video → GIF", description: "Convert video to animated GIF" },
  { value: "convert", label: "Convert Format", description: "Change container/codec (e.g., webm → mp4)" },
];

export const OUTPUT_FORMATS: Record<MediaConverterConfig["operation"], string[]> = {
  "video-to-audio": ["mp3", "wav"],
  "extract-audio": ["mp3", "wav", "aac"],
  "trim": ["mp4", "webm", "mp3", "wav", "gif"],
  "gif": ["gif"],
  "convert": ["mp4", "webm", "mp3", "wav", "gif"],
};

let ffmpegInstance: FFmpeg | null = null;
let loaded = false;

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance && loaded) return ffmpegInstance;
  ffmpegInstance = new FFmpeg();
  const base = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd/";
  await ffmpegInstance.load({
    coreURL: await toBlobURL(`${base}ffmpeg-core.js`, "text/javascript"),
    wasmURL: await toBlobURL(`${base}ffmpeg-core.wasm`, "application/wasm"),
  });
  loaded = true;
  return ffmpegInstance;
}

export async function convertMedia(
  file: File,
  config: MediaConverterConfig,
  onProgress?: (pct: number) => void,
  onLog?: (msg: string) => void
): Promise<Blob> {
  const ffmpeg = await getFFmpeg();
  ffmpeg.on("log", ({ message }) => onLog?.(message));
  ffmpeg.on("progress", ({ progress }) => onProgress?.(Math.round(progress * 100)));

  const inputName = `input${file.name.match(/\.[^.]+$/)?.[0] || ".mp4"}`;
  const outputExt = config.outputFormat || (config.operation === "gif" ? "gif" : config.operation === "video-to-audio" ? "mp3" : "mp4");
  const outputName = `output.${outputExt}`;

  await ffmpeg.writeFile(inputName, await fetchFile(file));

  let args: string[] = [];

  switch (config.operation) {
    case "video-to-audio":
      args = ["-i", inputName, "-vn", "-acodec", config.audioCodec || "libmp3lame", "-q:a", "2", outputName];
      break;
    case "extract-audio":
      args = ["-i", inputName, "-vn", "-acodec", config.audioCodec || "copy", outputName];
      break;
    case "trim": {
      const start = config.startTime ?? 0;
      const end = config.endTime ?? 0;
      const duration = end > start ? end - start : 0;
      args = ["-i", inputName];
      if (start > 0) args.push("-ss", String(start));
      if (duration > 0) args.push("-t", String(duration));
      if (outputExt === "gif") {
        args.push("-vf", `fps=${config.fps || 10},scale=${config.width || 480}:-1:flags=lanczos`);
      } else {
        args.push("-c", config.videoCodec || "copy", "-c:a", config.audioCodec || "copy");
      }
      args.push(outputName);
      break;
    }
    case "gif": {
      const start = config.startTime ?? 0;
      const end = config.endTime ?? 0;
      const duration = end > start ? end - start : 0;
      args = ["-i", inputName];
      if (start > 0) args.push("-ss", String(start));
      if (duration > 0) args.push("-t", String(duration));
      args.push("-vf", `fps=${config.fps || 10},scale=${config.width || 480}:-1:flags=lanczos,palettegen`, "palette.png");
      args.push("-i", inputName);
      if (start > 0) args.push("-ss", String(start));
      if (duration > 0) args.push("-t", String(duration));
      args.push("-lavfi", `fps=${config.fps || 10},scale=${config.width || 480}:-1:flags=lanczos [x]; [x][1:v] paletteuse`, outputName);
      break;
    }
    case "convert":
      args = ["-i", inputName, "-c:v", config.videoCodec || "libx264", "-c:a", config.audioCodec || "aac", outputName];
      break;
  }

  const code = await ffmpeg.exec(args);
  if (code !== 0) throw new Error(`FFmpeg exited with code ${code}`);

  const data = await ffmpeg.readFile(outputName);
  const buffer = (data as Uint8Array).buffer.slice((data as Uint8Array).byteOffset, (data as Uint8Array).byteOffset + (data as Uint8Array).byteLength) as ArrayBuffer;
  const blob = new Blob([buffer], { type: mimeForExt(outputExt) });
  return blob;
}

function mimeForExt(ext: string): string {
  switch (ext) {
    case "mp4": return "video/mp4";
    case "webm": return "video/webm";
    case "mp3": return "audio/mpeg";
    case "wav": return "audio/wav";
    case "aac": return "audio/aac";
    case "gif": return "image/gif";
    default: return "application/octet-stream";
  }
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

export function resetFFmpeg(): void {
  if (ffmpegInstance) {
    ffmpegInstance.terminate();
    ffmpegInstance = null;
    loaded = false;
  }
}