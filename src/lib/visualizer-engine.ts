export type VisualizerStyle = "bar" | "wave" | "radial" | "mirror" | "blob";

export type BgChoice = "transparent" | "dark" | "light" | "custom";

export interface VisualizerSettings {
  style: VisualizerStyle;
  color: string;
  bg: string | null;
  barWidth: number;
  barGap: number;
  sensitivity: number;
  smoothing: number;
  fftSize: number;
  radialLength: number;
}

export const STYLE_OPTIONS: { id: VisualizerStyle; label: string }[] = [
  { id: "bar", label: "Bar" },
  { id: "wave", label: "Wave" },
  { id: "radial", label: "Radial" },
  { id: "mirror", label: "Mirror" },
  { id: "blob", label: "Blob" },
];

export const COLOR_PRESETS = [
  { name: "Violet", value: "#8b5cf6" },
  { name: "Cyan", value: "#22d3ee" },
  { name: "Emerald", value: "#34d399" },
  { name: "Amber", value: "#f59e0b" },
  { name: "Rose", value: "#fb7185" },
  { name: "White", value: "#ffffff" },
];

export const BG_OPTIONS: { id: BgChoice; label: string }[] = [
  { id: "transparent", label: "Transparent" },
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
  { id: "custom", label: "Custom" },
];

export function computePeaks(buffer: AudioBuffer, bars: number): number[] {
  const data = buffer.getChannelData(0);
  const peaks: number[] = [];
  const size = Math.max(1, Math.floor(data.length / bars));
  for (let i = 0; i < bars; i++) {
    let max = 0;
    for (let j = 0; j < size; j++) {
      const v = Math.abs(data[i * size + j] ?? 0);
      if (v > max) max = v;
    }
    peaks.push(Math.min(1, Math.pow(max, 0.6)));
  }
  return peaks;
}

export function synthFromPeaks(peaks: number[], out: Uint8Array): Uint8Array {
  const n = peaks.length;
  for (let i = 0; i < out.length; i++) {
    const idx = Math.min(n - 1, Math.floor((i / out.length) * n));
    out[i] = Math.round(peaks[idx] * 255);
  }
  return out;
}

export function drawVisualizer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  freq: Uint8Array,
  time: Uint8Array,
  s: VisualizerSettings
) {
  ctx.clearRect(0, 0, width, height);
  if (s.bg) {
    ctx.fillStyle = s.bg;
    ctx.fillRect(0, 0, width, height);
  }

  const binCount = freq.length;
  const barCount = Math.max(1, Math.min(Math.floor((width + s.barGap) / (s.barWidth + s.barGap)), 320));
  const values: number[] = [];
  for (let i = 0; i < barCount; i++) {
    const idx = Math.min(binCount - 1, Math.floor((i / Math.max(1, barCount - 1)) * (binCount - 1)));
    values.push(Math.min(1, (freq[idx] / 255) * s.sensitivity));
  }

  ctx.fillStyle = s.color;
  ctx.strokeStyle = s.color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (s.style) {
    case "bar": {
      const maxH = height - 6;
      for (let i = 0; i < barCount; i++) {
        const h = Math.max(1, values[i] * maxH);
        const x = i * (s.barWidth + s.barGap);
        ctx.beginPath();
        ctx.roundRect(x, height - h, s.barWidth, h, Math.min(s.barWidth / 2, 3));
        ctx.fill();
      }
      break;
    }
    case "mirror": {
      const mid = height / 2;
      const maxH = mid - 4;
      for (let i = 0; i < barCount; i++) {
        const h = Math.max(1, values[i] * maxH);
        const x = i * (s.barWidth + s.barGap);
        ctx.beginPath();
        ctx.roundRect(x, mid - h, s.barWidth, h * 2, Math.min(s.barWidth / 2, 3));
        ctx.fill();
      }
      break;
    }
    case "wave": {
      const mid = height / 2;
      const amp = Math.min(width, height) * 0.42 * (0.4 + s.sensitivity * 0.6);
      const n = time.length;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const idx = Math.min(n - 1, Math.floor((x / Math.max(1, width - 1)) * (n - 1)));
        const y = mid - ((time[idx] - 128) / 128) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineTo(width, mid);
      ctx.lineTo(0, mid);
      ctx.closePath();
      ctx.globalAlpha = 0.15;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const idx = Math.min(n - 1, Math.floor((x / Math.max(1, width - 1)) * (n - 1)));
        const y = mid - ((time[idx] - 128) / 128) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      break;
    }
    case "radial": {
      const cx = width / 2;
      const cy = height / 2;
      const R = Math.min(width, height) / 2 - 8;
      const count = Math.min(barCount, 180);
      const innerR = R * 0.14;
      const bw = Math.max(2, s.barWidth);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        const len = innerR + values[i] * R * s.radialLength;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.roundRect(innerR, -bw / 2, Math.max(2, len - innerR), bw, Math.min(bw / 2, 2));
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "blob": {
      const cx = width / 2;
      const cy = height / 2;
      const baseR = Math.min(width, height) * 0.14;
      const amp = Math.min(width, height) * 0.3 * (0.4 + s.sensitivity * 0.6);
      let sum = 0;
      for (let i = 0; i < time.length; i++) {
        const d = (time[i] - 128) / 128;
        sum += d * d;
      }
      const rms = Math.min(1, Math.sqrt(sum / Math.max(1, time.length)));
      const N = 64;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const angle = (i / N) * Math.PI * 2;
        const idx = Math.min(binCount - 1, Math.floor((i / N) * binCount));
        const wob = (freq[idx] / 255) * 2 - 1;
        const r = Math.max(4, baseR + amp * (0.75 * rms + 0.25 * wob * rms));
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
}

export interface VideoFormat {
  mime: string;
  ext: "mp4" | "webm";
}

export function pickVideoMime(transparent: boolean): VideoFormat | null {
  if (typeof MediaRecorder === "undefined") return null;
  const mp4 = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4;codecs=avc1.42E01E",
    "video/mp4",
  ];
  const webm = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  const ordered = transparent
    ? [...webm, ...mp4]
    : [...mp4, ...webm];
  for (const m of ordered) {
    if (MediaRecorder.isTypeSupported(m)) {
      return { mime: m, ext: m.includes("mp4") ? "mp4" : "webm" };
    }
  }
  return null;
}
