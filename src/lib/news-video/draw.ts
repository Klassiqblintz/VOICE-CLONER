import type { AvatarStyle, Scene, Storyboard } from "@/lib/news-video/types";

export type ThemeKey = Storyboard["theme"];

export const THEMES: Record<
  ThemeKey,
  { bg: string; accent: string; accent2: string; text: string; muted: string; card: string; kicker: string }
> = {
  "news-mono": {
    bg: "#0a0a0a",
    accent: "#fafafa",
    accent2: "#71717a",
    text: "#ffffff",
    muted: "#a1a1aa",
    card: "rgba(255,255,255,0.08)",
    kicker: "#3b82f6",
  },
  "tech-blue": {
    bg: "#050a18",
    accent: "#38bdf8",
    accent2: "#2563eb",
    text: "#f8fafc",
    muted: "#94a3b8",
    card: "rgba(56,189,248,0.12)",
    kicker: "#38bdf8",
  },
  "finance-gold": {
    bg: "#0a0a05",
    accent: "#fbbf24",
    accent2: "#b45309",
    text: "#fefce8",
    muted: "#a8a29e",
    card: "rgba(251,191,36,0.12)",
    kicker: "#fbbf24",
  },
  "warning-red": {
    bg: "#150505",
    accent: "#f87171",
    accent2: "#dc2626",
    text: "#fef2f2",
    muted: "#ca8a8a",
    card: "rgba(248,113,113,0.12)",
    kicker: "#f87171",
  },
  "creator-purple": {
    bg: "#0d0615",
    accent: "#a78bfa",
    accent2: "#7c3aed",
    text: "#f5f3ff",
    muted: "#c4b5fd",
    card: "rgba(167,139,250,0.12)",
    kicker: "#a78bfa",
  },
  "studio-dark": {
    bg: "#08090c",
    accent: "#60a5fa",
    accent2: "#1e3a8a",
    text: "#f1f5f9",
    muted: "#94a3b8",
    card: "rgba(96,165,250,0.12)",
    kicker: "#60a5fa",
  },
  "weather-sky": {
    bg: "#04121f",
    accent: "#38bdf8",
    accent2: "#0ea5e9",
    text: "#f0f9ff",
    muted: "#7dd3fc",
    card: "rgba(56,189,248,0.14)",
    kicker: "#38bdf8",
  },
  "sports-green": {
    bg: "#04140b",
    accent: "#4ade80",
    accent2: "#16a34a",
    text: "#f0fdf4",
    muted: "#86efac",
    card: "rgba(74,222,128,0.12)",
    kicker: "#4ade80",
  },
  "health-teal": {
    bg: "#041210",
    accent: "#2dd4bf",
    accent2: "#0f766e",
    text: "#f0fdfa",
    muted: "#5eead4",
    card: "rgba(45,212,191,0.12)",
    kicker: "#2dd4bf",
  },
  "opinion-rose": {
    bg: "#15070c",
    accent: "#fb7185",
    accent2: "#be123c",
    text: "#fff1f2",
    muted: "#fda4af",
    card: "rgba(251,113,133,0.12)",
    kicker: "#fb7185",
  },
  "community-orange": {
    bg: "#150a04",
    accent: "#fb923c",
    accent2: "#c2410c",
    text: "#fff7ed",
    muted: "#fdba74",
    card: "rgba(251,146,60,0.12)",
    kicker: "#fb923c",
  },
  "morning-sun": {
    bg: "#141004",
    accent: "#fbbf24",
    accent2: "#d97706",
    text: "#fefce8",
    muted: "#fde68a",
    card: "rgba(251,191,36,0.14)",
    kicker: "#fbbf24",
  },
  "special-ink": {
    bg: "#050607",
    accent: "#e2e8f0",
    accent2: "#475569",
    text: "#f8fafc",
    muted: "#cbd5e1",
    card: "rgba(226,232,240,0.08)",
    kicker: "#94a3b8",
  },
};

export interface FrameSpec {
  storyboard: Storyboard;
  scene: Scene;
  sceneIndex: number;
  totalScenes: number;
  frame: number;
  fps: number;
  width: number;
  height: number;
  backgroundImage?: HTMLImageElement | null;
  avatarImage?: HTMLImageElement | null;
  avatarVideo?: HTMLVideoElement | null;
  avatarVideoChromaKey?: boolean;
}

const ICON_GLYPHS: Record<string, string> = {
  zap: "\u26a1",
  globe: "\u{1f310}",
  shield: "\u{1f6e1}\ufe0f",
  clock: "\u23f0",
  "trending-up": "\u{1f4c8}",
  users: "\u{1f465}",
  database: "\u{1f4be}",
  "alert-triangle": "\u26a0\ufe0f",
  check: "\u2713",
  x: "\u2715",
  "dollar-sign": "$",
  percent: "%",
  sparkles: "\u2728",
  cpu: "\u{1f5a5}\ufe0f",
  phone: "\u{1f4f1}",
  money: "\u{1f4b0}",
  heart: "\u2764\ufe0f",
  star: "\u2b50",
  sun: "\u2600\ufe0f",
  cloud: "\u2601\ufe0f",
};

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackgroundImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  t: number,
  theme: ThemeKey
) {
  const kb = { zoom: [1.0, 1.12] as [number, number], pan: [0.5, 0.5] as [number, number] };
  const zoom = kb.zoom[0] + (kb.zoom[1] - kb.zoom[0]) * t;
  const panX = kb.pan[0];
  const panY = kb.pan[1];

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const scale = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = panX * (w - dw);
  const dy = panY * (h - dh);

  ctx.save();
  ctx.drawImage(img, dx, dy, dw, dh);
  const themeColors = THEMES[theme];
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, hexToRgba(themeColors.bg, 0.72));
  grad.addColorStop(0.6, hexToRgba(themeColors.bg, 0.45));
  grad.addColorStop(1, hexToRgba(themeColors.bg, 0.9));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawFallbackBackground(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ThemeKey, seed: number) {
  const c = THEMES[theme];
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(seed % 7, 0, w - (seed % 13), h);
  grad.addColorStop(0, hexToRgba(c.accent, 0.14));
  grad.addColorStop(1, hexToRgba(c.accent2, 0.05));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawTopProgress(ctx: CanvasRenderingContext2D, w: number, sceneIndex: number, totalScenes: number, theme: ThemeKey) {
  const c = THEMES[theme];
  const barH = 6;
  const gap = w / totalScenes;
  for (let i = 0; i < totalScenes; i++) {
    ctx.fillStyle = i < sceneIndex ? hexToRgba(c.accent, 0.85) : "rgba(255,255,255,0.15)";
    ctx.fillRect(i * gap + gap * 0.18, barH + 8, gap * 0.64, barH);
  }
}

function drawKicker(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, theme: ThemeKey) {
  const c = THEMES[theme];
  ctx.font = "700 44px Inter, system-ui, sans-serif";
  ctx.fillStyle = c.kicker;
  const tw = ctx.measureText(text.toUpperCase()).width;
  ctx.fillRect(x, y - 34, tw + 36, 58);
  ctx.fillStyle = c.bg;
  ctx.fillText(text.toUpperCase(), x + 18, y + 8);
}

interface AvatarLayout {
  cx: number;
  cy: number;
  r: number;
  contentX: number;
  contentW: number;
  contentTop: number;
  contentBottom: number;
  nameX: number;
  nameY: number;
}

function computeAvatarLayout(
  style: AvatarStyle,
  avatarName: string,
  w: number,
  h: number
): AvatarLayout {
  const pad = Math.round(w * 0.07);
  const contentTop = Math.round(h * 0.16);
  const contentBottom = Math.round(h * 0.82);
  switch (style) {
    case "studio": {
      // Avatar on left half, content on right
      const r = Math.round(Math.min(w * 0.28, h * 0.32));
      const cx = Math.round(w * 0.25);
      const cy = Math.round(h * 0.42);
      return {
        cx,
        cy,
        r,
        contentX: Math.round(w * 0.52),
        contentW: Math.round(w * 0.42),
        contentTop,
        contentBottom,
        nameX: cx,
        nameY: cy + r + 40,
      };
    }
    case "split": {
      // Two avatars: primary left-center, secondary right-center; content middle
      const r = Math.round(Math.min(w * 0.2, h * 0.24));
      const cx = Math.round(w * 0.18);
      const cy = Math.round(h * 0.4);
      return {
        cx,
        cy,
        r,
        contentX: Math.round(w * 0.42),
        contentW: Math.round(w * 0.52),
        contentTop,
        contentBottom,
        nameX: cx,
        nameY: cy + r + 36,
      };
    }
    case "corner": {
      // Small avatar top-right
      const r = Math.round(w * 0.14);
      const cx = Math.round(w * 0.86);
      const cy = Math.round(h * 0.22);
      return {
        cx,
        cy,
        r,
        contentX: pad,
        contentW: Math.round(w * 0.66),
        contentTop,
        contentBottom,
        nameX: cx,
        nameY: cy + r + 30,
      };
    }
    case "bottom": {
      // Avatar bottom-left, content above
      const r = Math.round(w * 0.18);
      const cx = Math.round(w * 0.5);
      const cy = Math.round(h * 0.88);
      return {
        cx,
        cy,
        r,
        contentX: pad,
        contentW: w - pad * 2,
        contentTop,
        contentBottom: Math.round(h * 0.68),
        nameX: cx,
        nameY: cy + r + 28,
      };
    }
    case "grid": {
      // Small avatar top-left; content right
      const r = Math.round(w * 0.11);
      const cx = Math.round(w * 0.14);
      const cy = Math.round(h * 0.18);
      return {
        cx,
        cy,
        r,
        contentX: Math.round(w * 0.3),
        contentW: Math.round(w * 0.64),
        contentTop,
        contentBottom,
        nameX: cx,
        nameY: cy + r + 26,
      };
    }
    case "overlay": {
      // Avatar bottom-right over content
      const r = Math.round(w * 0.16);
      const cx = Math.round(w * 0.82);
      const cy = Math.round(h * 0.76);
      return {
        cx,
        cy,
        r,
        contentX: pad,
        contentW: Math.round(w * 0.72),
        contentTop,
        contentBottom: Math.round(h * 0.68),
        nameX: cx,
        nameY: cy + r + 28,
      };
    }
  }
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

const SKIN_TONES = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac"];
const HAIR_COLORS = ["#1f2937", "#78350f", "#111827", "#374151", "#b45309", "#4c1d95"];
const OUTFIT_COLORS = ["#1d4ed8", "#0f766e", "#7c3aed", "#b91c1c", "#334155", "#a16207"];

// Offscreen canvas for chroma key processing (reuse across frames)
const chromaCanvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(512, 512) : null;
const chromaCtx = chromaCanvas ? chromaCanvas.getContext("2d", { willReadFrequently: true }) : null;

/** Apply green-screen chroma key to a video frame drawn on an offscreen canvas. */
function applyChromaKey(
  video: HTMLVideoElement,
  dw: number,
  dh: number,
  keyColor: { r: number; g: number; b: number } = { r: 0, g: 170, b: 0 },
  tolerance = 0.35
): ImageData | null {
  if (!chromaCanvas || !chromaCtx) return null;
  // Resize offscreen canvas to match video draw size
  if (chromaCanvas.width !== dw || chromaCanvas.height !== dh) {
    chromaCanvas.width = dw;
    chromaCanvas.height = dh;
  }
  chromaCtx.clearRect(0, 0, dw, dh);
  chromaCtx.drawImage(video, 0, 0, dw, dh);
  const imgData = chromaCtx.getImageData(0, 0, dw, dh);
  const data = imgData.data;
  const kr = keyColor.r;
  const kg = keyColor.g;
  const kb = keyColor.b;
  const tol = tolerance * 255;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // Green screen detection: G significantly higher than R and B
    const isGreen = g > r + 30 && g > b + 30 && g > 80;
    // Also check proximity to key color
    const dist = Math.sqrt((r - kr) ** 2 + (g - kg) ** 2 + (b - kb) ** 2);
    if (isGreen || dist < tol) {
      data[i + 3] = 0; // transparent
    }
  }
  return imgData;
}

/** Draw a video frame (with optional chroma key) at given position. Returns whether video was drawn. */
function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  x: number,
  y: number,
  dw: number,
  dh: number,
  chromaKey: boolean
): boolean {
  if (video.readyState < 2) return false; // HAVE_CURRENT_DATA
  if (chromaKey) {
    const imgData = applyChromaKey(video, dw, dh);
    if (imgData) {
      ctx.putImageData(imgData, x, y);
      return true;
    }
  }
  ctx.drawImage(video, x, y, dw, dh);
  return true;
}

/** Draw a speaking-head avatar (video if provided, else image, else generated silhouette). */
function drawAvatar(
  ctx: CanvasRenderingContext2D,
  layout: AvatarLayout,
  avatar: { name: string; role?: string; imageUrl?: string; videoUrl?: string; chromaKey?: boolean; videoLoop?: boolean },
  avatarImage: HTMLImageElement | null,
  avatarVideo: HTMLVideoElement | null,
  avatarVideoChromaKey: boolean,
  frame: number,
  fps: number,
  talking: boolean,
  theme: ThemeKey,
  w: number,
  h: number,
  secondary = false
) {
  const c = THEMES[theme];
  const { cx, cy, r } = layout;
  const seed = hashString(avatar.name);
  const bob = talking ? Math.sin((frame / fps) * Math.PI * 2) * 6 : 0;
  const breathe = Math.sin((frame / fps) * Math.PI * 0.8) * 2;
  const cyAnim = cy + bob + breathe;

  // Glow ring
  const glow = ctx.createRadialGradient(cx, cyAnim, r * 0.5, cx, cyAnim, r * 1.25);
  glow.addColorStop(0, talking ? hexToRgba(c.accent, 0.35) : hexToRgba(c.accent, 0.12));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - r * 1.4, cyAnim - r * 1.4, r * 2.8, r * 2.8);

  // Avatar circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cyAnim, r, 0, Math.PI * 2);
  ctx.fillStyle = secondary ? "rgba(255,255,255,0.08)" : hexToRgba(c.bg, 0.9);
  ctx.fill();
  ctx.strokeStyle = talking ? c.accent : "rgba(255,255,255,0.35)";
  ctx.lineWidth = talking ? 6 : 4;
  ctx.stroke();
  ctx.clip();

  const hasVideo = !!avatarVideo && !secondary;
  const hasImage = !!avatarImage && !hasVideo && !secondary;
  const dw = r * 2;
  const dh = r * 2;

  let videoDrawn = false;
  if (hasVideo) {
    videoDrawn = drawVideoFrame(ctx, avatarVideo, cx - dw / 2, cyAnim - dh / 2, dw, dh, avatarVideoChromaKey || !!avatar.chromaKey);
  }

  if (!videoDrawn) {
    if (hasImage) {
      const iw = avatarImage!.naturalWidth || avatarImage!.width;
      const ih = avatarImage!.naturalHeight || avatarImage!.height;
      const scale = Math.max(dw / iw, dh / ih);
      const idw = iw * scale;
      const idh = ih * scale;
      ctx.drawImage(avatarImage!, cx - idw / 2, cyAnim - idh / 2, idw, idh);
    } else {
      // Generated presenter silhouette
      const skin = SKIN_TONES[seed % SKIN_TONES.length];
      const hair = HAIR_COLORS[(seed >> 3) % HAIR_COLORS.length];
      const outfit = OUTFIT_COLORS[(seed >> 5) % OUTFIT_COLORS.length];

      // Shoulders + torso
      ctx.fillStyle = outfit;
    ctx.beginPath();
    ctx.ellipse(cx, cyAnim + r * 0.78, r * 0.85, r * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
    // Collar
    ctx.fillStyle = hexToRgba("#ffffff", 0.25);
    ctx.beginPath();
    ctx.moveTo(cx, cyAnim + r * 0.62);
    ctx.lineTo(cx - r * 0.28, cyAnim + r * 0.95);
    ctx.lineTo(cx + r * 0.28, cyAnim + r * 0.95);
    ctx.closePath();
    ctx.fill();

    // Neck
    ctx.fillStyle = skin;
    ctx.fillRect(cx - r * 0.13, cyAnim - r * 0.1, r * 0.26, r * 0.45);

    // Head
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(cx, cyAnim - r * 0.28, r * 0.52, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(cx, cyAnim - r * 0.46, r * 0.54, r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cyAnim - r * 0.44, r * 0.2, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(cx - r * 0.18, cyAnim - r * 0.3, r * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + r * 0.18, cyAnim - r * 0.3, r * 0.05, 0, Math.PI * 2);
    ctx.fill();

    // Mouth (animates when talking)
    const mouthW = r * 0.24;
    const mouthH = talking ? r * 0.06 + Math.abs(Math.sin((frame / fps) * 7)) * r * 0.07 : r * 0.045;
    ctx.fillStyle = "#7f1d1d";
    ctx.beginPath();
    ctx.ellipse(cx, cyAnim - r * 0.06, mouthW, mouthH, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
  ctx.restore();

  // Name bar
  const nameBarW = Math.min(w * 0.42, ctx.measureText(avatar.name.toUpperCase()).width + 90);
  const nameBarH = Math.round(h * 0.055);
  ctx.fillStyle = "rgba(0,0,0,0.72)";
  roundedRect(ctx, layout.nameX - nameBarW / 2, layout.nameY - nameBarH / 2, nameBarW, nameBarH, 14);
  ctx.fill();
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 3;
  roundedRect(ctx, layout.nameX - nameBarW / 2, layout.nameY - nameBarH / 2, nameBarW, nameBarH, 14);
  ctx.stroke();
  ctx.font = `700 ${Math.round(h * 0.026)}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(avatar.name.toUpperCase(), layout.nameX, layout.nameY);
  if (avatar.role) {
    ctx.font = `500 ${Math.round(h * 0.02)}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = c.accent;
    ctx.fillText(avatar.role, layout.nameX, layout.nameY + Math.round(h * 0.038));
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // "TALKING" indicator dot
  if (talking) {
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(cx + r + 12, cyAnim - r + 10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "700 22px Inter, system-ui, sans-serif";
    ctx.fillStyle = c.accent;
    ctx.fillText("LIVE", cx + r + 28, cyAnim - r + 15);
  }
}

/** Draws a second (guest) avatar for split layouts, mirrored placement. */
function drawGuestAvatar(
  ctx: CanvasRenderingContext2D,
  style: AvatarStyle,
  w: number,
  h: number,
  avatar: { name: string; role?: string },
  frame: number,
  fps: number,
  talking: boolean,
  theme: ThemeKey
) {
  if (style !== "split") return;
  const r = Math.round(w * 0.2);
  const cx = Math.round(w * 0.82);
  const cy = Math.round(h * 0.4);
  const c = THEMES[theme];
  const bob = Math.sin((frame / fps) * Math.PI * 1.6 + 1) * 4;
  const cyAnim = cy + bob;
  const seed = hashString(avatar.name + "guest");
  const skin = SKIN_TONES[seed % SKIN_TONES.length];
  const hair = HAIR_COLORS[(seed >> 3) % HAIR_COLORS.length];
  const outfit = OUTFIT_COLORS[(seed >> 5) % OUTFIT_COLORS.length];

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cyAnim, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.82)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.3)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.clip();

  ctx.fillStyle = outfit;
  ctx.beginPath();
  ctx.ellipse(cx, cyAnim + r * 0.78, r * 0.85, r * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skin;
  ctx.fillRect(cx - r * 0.13, cyAnim - r * 0.1, r * 0.26, r * 0.45);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(cx, cyAnim - r * 0.28, r * 0.52, r * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.ellipse(cx, cyAnim - r * 0.46, r * 0.54, r * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.arc(cx - r * 0.18, cyAnim - r * 0.3, r * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + r * 0.18, cyAnim - r * 0.3, r * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "rgba(0,0,0,0.72)";
  const nameBarW = Math.min(w * 0.4, ctx.measureText(avatar.name.toUpperCase()).width + 80);
  const nameBarH = Math.round(h * 0.05);
  roundedRect(ctx, cx - nameBarW / 2, cy + r + 24 - nameBarH / 2, nameBarW, nameBarH, 14);
  ctx.fill();
  ctx.font = `700 ${Math.round(h * 0.024)}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(avatar.name.toUpperCase(), cx, cy + r + 24);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  void c;
  void talking;
}

export function drawFrame(ctx: CanvasRenderingContext2D, spec: FrameSpec) {
  const { storyboard, scene, sceneIndex, totalScenes, frame, fps, width: w, height: h } = spec;
  const theme = storyboard.theme;
  const c = THEMES[theme];
  const t = Math.min(1, Math.max(0, frame / Math.max(1, scene.duration * fps - 1)));
  const progress = Math.min(1, (frame + 1) / (scene.duration * fps));

  ctx.clearRect(0, 0, w, h);

  if (spec.backgroundImage) {
    drawBackgroundImage(ctx, spec.backgroundImage, w, h, t, theme);
  } else {
    drawFallbackBackground(ctx, w, h, theme, sceneIndex + 1);
  }

  drawTopProgress(ctx, w, sceneIndex, totalScenes, theme);

  const avatar = storyboard.avatar;
  const avatarStyle = storyboard.avatarStyle || (avatar ? "studio" : undefined);
  const talking = !!scene.voice?.text;

  const pad = Math.round(w * 0.07);
  const contentTop = Math.round(h * 0.16);
  const contentBottom = Math.round(h * 0.82);
  const layout = avatarStyle
    ? computeAvatarLayout(avatarStyle, avatar?.name || "Anchor", w, h)
    : {
        cx: 0,
        cy: 0,
        r: 0,
        contentX: pad,
        contentW: w - pad * 2,
        contentTop,
        contentBottom,
        nameX: 0,
        nameY: 0,
      };
  const textX = layout.contentX;
  const textMaxW = layout.contentW;

  const fadeIn = Math.min(1, frame / Math.max(1, fps * 0.4));
  const slide = (1 - fadeIn) * 60;

  ctx.save();
  ctx.globalAlpha = fadeIn;

  switch (scene.type) {
    case "hook": {
      if (scene.kicker) {
        drawKicker(ctx, scene.kicker, textX, contentTop + 30, theme);
      }
      if (scene.headline) {
        ctx.font = "800 74px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.text;
        ctx.textBaseline = "top";
        const lines = wrapText(ctx, scene.headline, textMaxW);
        let y = contentTop + 70;
        for (const line of lines.slice(0, 4)) {
          ctx.fillText(line, textX, y + slide);
          y += 88;
        }
        ctx.textBaseline = "alphabetic";
      }
      break;
    }
    case "stat-hero": {
      if (scene.headline) {
        ctx.font = "700 44px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.muted;
        ctx.textBaseline = "top";
        const lines = wrapText(ctx, scene.headline, textMaxW);
        let y = contentTop + 20;
        for (const line of lines.slice(0, 3)) {
          ctx.fillText(line, textX, y + slide);
          y += 56;
        }
      }
      const stats = scene.stats || [];
      const statTop = contentTop + (scene.headline ? 200 : 60);
      const cardH = Math.round(h * 0.16);
      stats.slice(0, 4).forEach((s, i) => {
        const cardW = textMaxW;
        const y = statTop + i * (cardH + 16);
        if (y + cardH > contentBottom) return;
        ctx.fillStyle = s.accent ? hexToRgba(c.accent, 0.2) : c.card;
        roundedRect(ctx, textX, y, cardW, cardH, 24);
        ctx.fill();
        ctx.strokeStyle = s.accent ? hexToRgba(c.accent, 0.6) : "rgba(255,255,255,0.12)";
        ctx.lineWidth = 2;
        roundedRect(ctx, textX, y, cardW, cardH, 24);
        ctx.stroke();
        ctx.font = "800 84px Inter, system-ui, sans-serif";
        ctx.fillStyle = s.accent ? c.accent : c.text;
        ctx.fillText(s.big, textX + 32, y + 38);
        ctx.font = "500 32px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.muted;
        ctx.fillText(s.label, textX + 32, y + cardH - 50);
      });
      break;
    }
    case "feature-list": {
      if (scene.headline) {
        ctx.font = "700 46px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.text;
        ctx.textBaseline = "top";
        const lines = wrapText(ctx, scene.headline, textMaxW);
        let y = contentTop + 10;
        for (const line of lines.slice(0, 2)) {
          ctx.fillText(line, textX, y + slide);
          y += 56;
        }
      }
      const features = scene.features || [];
      const rowH = Math.round(h * 0.1);
      const startY = contentTop + (scene.headline ? 120 : 50);
      const maxRows = Math.floor((contentBottom - startY) / (rowH + 14));
      features.slice(0, maxRows).forEach((f, i) => {
        const reveal = Math.min(1, Math.max(0, (frame - i * fps * 0.25) / (fps * 0.4)));
        if (reveal <= 0) return;
        const y = startY + i * (rowH + 14);
        ctx.globalAlpha = fadeIn * reveal;
        ctx.fillStyle = c.card;
        roundedRect(ctx, textX, y, textMaxW, rowH, 20);
        ctx.fill();
        const icon = ICON_GLYPHS[f.icon] || "\u2713";
        ctx.font = "40px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.accent;
        ctx.fillText(icon, textX + 28, y + rowH * 0.6);
        ctx.font = "600 34px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.text;
        const textLines = wrapText(ctx, f.text, textMaxW - 130);
        ctx.fillText(textLines.slice(0, 1)[0] || "", textX + 104, y + rowH * 0.6);
        ctx.globalAlpha = fadeIn;
      });
      break;
    }
    case "quote": {
      const qx = textX;
      const qy = contentTop + 40;
      ctx.font = "italic 800 52px Georgia, serif";
      ctx.fillStyle = c.text;
      ctx.textBaseline = "top";
      const lines = wrapText(ctx, `\u201c${scene.quote.text}\u201d`, textMaxW);
      let y = qy;
      for (const line of lines.slice(0, 5)) {
        ctx.fillText(line, qx, y + slide);
        y += 70;
      }
      if (scene.quote.author) {
        ctx.font = "600 34px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.accent;
        ctx.fillText(`\u2014 ${scene.quote.author}`, qx, y + 26);
      }
      ctx.textBaseline = "alphabetic";
      break;
    }
    case "outro": {
      ctx.fillStyle = hexToRgba(c.bg, 0.4);
      ctx.fillRect(0, 0, w, h);
      const label = scene.channelName || "Klassiq News";
      ctx.font = "700 42px Inter, system-ui, sans-serif";
      ctx.fillStyle = c.muted;
      ctx.textAlign = "center";
      ctx.fillText(label, w / 2, h * 0.3);
      if (scene.cta) {
        ctx.font = "800 60px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.accent;
        const lines = wrapText(ctx, scene.cta, w - pad * 2);
        lines.slice(0, 2).forEach((line, i) => {
          ctx.fillText(line, w / 2, h * 0.38 + i * 80 + slide);
        });
      }
      ctx.font = "600 30px Inter, system-ui, sans-serif";
      ctx.fillStyle = c.muted;
      ctx.fillText("\u25cf  Subscribe  \u25cf  Follow  \u25cf  Share", w / 2, h * 0.62);
      ctx.textAlign = "left";
      break;
    }
  }

  ctx.restore();

  // Avatar (after content so it stays on top where overlapping)
  if (avatar && avatarStyle && scene.type !== "outro") {
    drawAvatar(
      ctx,
      layout,
      avatar,
      spec.avatarImage || null,
      spec.avatarVideo || null,
      !!avatar.chromaKey,
      frame,
      fps,
      talking,
      theme,
      w,
      h
    );
    if (avatarStyle === "split") {
      const guest = { name: "Guest", role: "Guest Speaker" };
      drawGuestAvatar(ctx, avatarStyle, w, h, guest, frame, fps, false, theme);
    }
  }

  // Bottom caption bar
  const narration = scene.voice?.text;
  if (narration && scene.type !== "outro") {
    const capH = Math.round(h * 0.11);
    const capY = h - capH - 40;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    roundedRect(ctx, pad - 20, capY - 10, w - (pad - 20) * 2, capH + 30, 24);
    ctx.fill();
    const fadeInCaptions = Math.min(1, progress * 3);
    ctx.globalAlpha = fadeInCaptions;
    ctx.font = "600 38px Inter, system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const capLines = wrapText(ctx, narration, w - pad * 2 - 20);
    const shown = capLines.slice(0, 2);
    shown.forEach((line, i) => {
      ctx.fillText(line, w / 2, capY + capH / 2 - (shown.length - 1) * 22 + i * 44);
    });
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}