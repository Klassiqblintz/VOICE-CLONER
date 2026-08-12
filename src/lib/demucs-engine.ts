import { ONNXHTDemucs } from "./demucs/onnx-htdemucs";
import { separateTracks } from "./demucs/apply";
import { getOrt } from "./demucs/ort-loader";

export const MODEL_URLS = [
  "https://media.githubusercontent.com/media/bakkot/demucs-js/main/htdemucs.onnx",
];
export const MODEL_MB = 166;

export interface Stem {
  channelData: Float32Array[];
  sampleRate: number;
}

export interface SeparationResult {
  vocals: Stem;
  drums: Stem;
  bass: Stem;
  other: Stem;
}

export type SeparationPhase = "download" | "processing";

let weightsCache: ArrayBuffer | null = null;

async function downloadModelWeights(
  onProgress?: (fraction: number) => void
): Promise<ArrayBuffer> {
  if (weightsCache) {
    onProgress?.(1);
    return weightsCache;
  }
  let lastError: string | null = null;
  for (const url of MODEL_URLS) {
    try {
      const res = await fetch(url);
      if (!res.ok || !res.body) {
        lastError = `HTTP ${res.status}`;
        continue;
      }
      const total = Number(res.headers.get("Content-Length")) || 0;
      const reader = res.body.getReader();
      const parts: Uint8Array[] = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        received += value.byteLength;
        if (total) onProgress?.(received / total);
      }
      const data = new Uint8Array(received);
      let offset = 0;
      for (const part of parts) {
        data.set(part, offset);
        offset += part.byteLength;
      }
      weightsCache = data.buffer;
      onProgress?.(1);
      return weightsCache;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(`Could not download the AI model (${lastError ?? "unknown error"})`);
}

let modelPromise: Promise<ONNXHTDemucs> | null = null;

function getModel(onProgress?: (fraction: number) => void): Promise<ONNXHTDemucs> {
  if (!modelPromise) {
    modelPromise = (async () => {
      await getOrt();
      const weights = await downloadModelWeights(onProgress);
      return ONNXHTDemucs.init(weights);
    })();
  }
  return modelPromise;
}

export async function toStereo44100(buffer: AudioBuffer): Promise<AudioBuffer> {
  if (buffer.sampleRate === 44100 && buffer.numberOfChannels === 2) return buffer;
  const ctx = new OfflineAudioContext(2, Math.ceil(buffer.duration * 44100), 44100);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  src.start(0);
  return ctx.startRendering();
}

export async function separateAudio(
  audio: AudioBuffer,
  onProgress?: (phase: SeparationPhase, fraction: number) => void
): Promise<SeparationResult> {
  const model = await getModel((f) => onProgress?.("download", f));
  const src = await toStereo44100(audio);
  const rawAudio = {
    channelData: [src.getChannelData(0), src.getChannelData(1)],
    sampleRate: src.sampleRate,
  };
  const tracks = await separateTracks(model, rawAudio, (done, total) =>
    onProgress?.("processing", total > 0 ? done / total : 0)
  );
  return {
    vocals: tracks.vocals,
    drums: tracks.drums,
    bass: tracks.bass,
    other: tracks.other,
  };
}

export function stemToAudioBuffer(stem: Stem): AudioBuffer {
  const ctx = new OfflineAudioContext(2, 1, stem.sampleRate);
  const length = stem.channelData[0].length;
  const buf = ctx.createBuffer(stem.channelData.length, length, stem.sampleRate);
  stem.channelData.forEach((c, i) => buf.getChannelData(i).set(c));
  return buf;
}

export function mixStems(stems: Stem[]): Stem {
  const first = stems[0];
  const channels = first.channelData.length;
  const length = first.channelData[0].length;
  const out: Float32Array[] = [];
  for (let c = 0; c < channels; c++) {
    const sum = new Float32Array(length);
    for (const stem of stems) {
      const data = stem.channelData[c];
      for (let i = 0; i < length; i++) sum[i] += data[i];
    }
    out.push(sum);
  }
  return { channelData: out, sampleRate: first.sampleRate };
}
