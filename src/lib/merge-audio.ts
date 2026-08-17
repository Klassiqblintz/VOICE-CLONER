"use client";

import { Mp3Encoder } from "lamejs";

const SAMPLE_RATE = 44100;
const GAP_SAMPLES = Math.round(0.4 * SAMPLE_RATE);

export interface MergedAudio {
  blob: Blob;
  mime: string;
  extension: "mp3" | "wav";
}

function toInt16(pcm: Float32Array): Int16Array {
  const int16 = new Int16Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return int16;
}

function encodeMp3(pcm: Float32Array): Blob {
  const encoder = new Mp3Encoder(1, SAMPLE_RATE, 128);
  const int16 = toInt16(pcm);
  const out: Int8Array[] = [];
  const blockSize = 1152;
  for (let i = 0; i < int16.length; i += blockSize) {
    const chunk = int16.subarray(i, Math.min(i + blockSize, int16.length));
    const encoded = encoder.encodeBuffer(chunk);
    if (encoded.length > 0) out.push(encoded);
  }
  const end = encoder.flush();
  if (end.length > 0) out.push(end);
  const total = out.reduce((sum, b) => sum + b.length, 0);
  const result = new Int8Array(total);
  let pos = 0;
  for (const b of out) {
    result.set(b, pos);
    pos += b.length;
  }
  return new Blob([result], { type: "audio/mpeg" });
}

function encodeWav(pcm: Float32Array): Blob {
  const numSamples = pcm.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, numSamples * 2, true);
  const int16 = toInt16(pcm);
  let offset = 44;
  for (let i = 0; i < int16.length; i++) {
    view.setInt16(offset, int16[i], true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export async function mergeSegments(blobs: Blob[]): Promise<MergedAudio> {
  const ctx = new AudioContext();
  try {
    const buffers: AudioBuffer[] = [];
    for (const blob of blobs) {
      const ab = await blob.arrayBuffer();
      buffers.push(await ctx.decodeAudioData(ab));
    }

    const total =
      buffers.reduce((sum, b) => sum + b.length, 0) +
      GAP_SAMPLES * Math.max(0, buffers.length - 1);
    const combined = new Float32Array(total);
    let offset = 0;
    for (const b of buffers) {
      const data = b.getChannelData(0);
      combined.set(data, offset);
      offset += data.length + GAP_SAMPLES;
    }

    try {
      return { blob: encodeMp3(combined), mime: "audio/mpeg", extension: "mp3" };
    } catch {
      return { blob: encodeWav(combined), mime: "audio/wav", extension: "wav" };
    }
  } finally {
    await ctx.close().catch(() => {});
  }
}