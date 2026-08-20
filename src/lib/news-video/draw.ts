import type { Scene, Storyboard } from "@/lib/news-video/types";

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
};

export interface FrameSpec {
  storyboard: Storyboard;
  scene: Scene;
  sceneIndex: number;
  totalScenes: number;
  frame: number; // 0-based frame within scene
  fps: number;
  width: number;
  height: number;
  backgroundImage?: HTMLImageElement | null;
}

const ICON_GLYPHS: Record<string, string> = {
  zap: "\u26a1",
  globe: "\U0001f310",
  shield: "\U0001f6e1\ufe0f",
  clock: "\u23f0",
  "trending-up": "\U0001f4c8",
  users: "\U0001f465",
  database: "\U0001f4be",
  "alert-triangle": "\u26a0\ufe0f",
  check: "\u2713",
  x: "\u2715",
  "dollar-sign": "$",
  percent: "%",
  sparkles: "\u2728",
  cpu: "\U0001f5a5\ufe0f",
  phone: "\U0001f4f1",
  money: "\U0001f4b0",
  heart: "\u2764\ufe0f",
  star: "\u2b50",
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

  const pad = Math.round(w * 0.07);
  const contentTop = Math.round(h * 0.16);
  const contentBottom = Math.round(h * 0.82);

  const fadeIn = Math.min(1, frame / Math.max(1, fps * 0.4));
  const slide = (1 - fadeIn) * 60;

  ctx.save();
  ctx.globalAlpha = fadeIn;

  switch (scene.type) {
    case "hook": {
      if (scene.kicker) {
        drawKicker(ctx, scene.kicker, pad, contentTop + 30, theme);
      }
      if (scene.headline) {
        ctx.font = "800 84px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.text;
        ctx.textBaseline = "top";
        const lines = wrapText(ctx, scene.headline, w - pad * 2);
        let y = contentTop + 70;
        for (const line of lines.slice(0, 4)) {
          ctx.fillText(line, pad, y + slide);
          y += 96;
        }
        ctx.textBaseline = "alphabetic";
      }
      break;
    }
    case "stat-hero": {
      if (scene.headline) {
        ctx.font = "700 50px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.muted;
        ctx.textBaseline = "top";
        const lines = wrapText(ctx, scene.headline, w - pad * 2);
        let y = contentTop + 20;
        for (const line of lines.slice(0, 3)) {
          ctx.fillText(line, pad, y + slide);
          y += 60;
        }
      }
      const stats = scene.stats || [];
      const statTop = contentTop + (scene.headline ? 220 : 60);
      const cardH = Math.round(h * 0.18);
      stats.slice(0, 4).forEach((s, i) => {
        const cardW = w - pad * 2;
        const y = statTop + i * (cardH + 20);
        if (y + cardH > contentBottom) return;
        ctx.fillStyle = s.accent ? hexToRgba(c.accent, 0.2) : c.card;
        roundedRect(ctx, pad, y, cardW, cardH, 28);
        ctx.fill();
        ctx.strokeStyle = s.accent ? hexToRgba(c.accent, 0.6) : "rgba(255,255,255,0.12)";
        ctx.lineWidth = 2;
        roundedRect(ctx, pad, y, cardW, cardH, 28);
        ctx.stroke();
        ctx.font = "800 96px Inter, system-ui, sans-serif";
        ctx.fillStyle = s.accent ? c.accent : c.text;
        ctx.fillText(s.big, pad + 40, y + 42);
        ctx.font = "500 38px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.muted;
        ctx.fillText(s.label, pad + 40, y + cardH - 58);
      });
      break;
    }
    case "feature-list": {
      if (scene.headline) {
        ctx.font = "700 52px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.text;
        ctx.textBaseline = "top";
        const lines = wrapText(ctx, scene.headline, w - pad * 2);
        let y = contentTop + 10;
        for (const line of lines.slice(0, 2)) {
          ctx.fillText(line, pad, y + slide);
          y += 62;
        }
      }
      const features = scene.features || [];
      const rowH = Math.round(h * 0.105);
      const startY = contentTop + (scene.headline ? 130 : 50);
      const maxRows = Math.floor((contentBottom - startY) / (rowH + 18));
      features.slice(0, maxRows).forEach((f, i) => {
        const reveal = Math.min(1, Math.max(0, (frame - i * fps * 0.25) / (fps * 0.4)));
        if (reveal <= 0) return;
        const y = startY + i * (rowH + 18);
        const x = pad;
        ctx.globalAlpha = fadeIn * reveal;
        ctx.fillStyle = c.card;
        roundedRect(ctx, x, y, w - pad * 2, rowH, 24);
        ctx.fill();
        const icon = ICON_GLYPHS[f.icon] || "\u2713";
        ctx.font = "44px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.accent;
        ctx.fillText(icon, x + 32, y + rowH * 0.62);
        ctx.font = "600 40px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.text;
        const textLines = wrapText(ctx, f.text, w - pad * 2 - 140);
        ctx.fillText(textLines.slice(0, 1)[0] || "", x + 120, y + rowH * 0.62);
        ctx.globalAlpha = fadeIn;
      });
      break;
    }
    case "quote": {
      const qx = pad;
      const qy = contentTop + 40;
      const qw = w - pad * 2;
      ctx.font = "italic 800 62px Georgia, serif";
      ctx.fillStyle = c.text;
      ctx.textBaseline = "top";
      const lines = wrapText(ctx, `\u201c${scene.quote.text}\u201d`, qw);
      let y = qy;
      for (const line of lines.slice(0, 5)) {
        ctx.fillText(line, qx, y + slide);
        y += 78;
      }
      if (scene.quote.author) {
        ctx.font = "600 40px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.accent;
        ctx.fillText(`\u2014 ${scene.quote.author}`, qx, y + 30);
      }
      ctx.textBaseline = "alphabetic";
      break;
    }
    case "outro": {
      ctx.fillStyle = hexToRgba(c.bg, 0.4);
      ctx.fillRect(0, 0, w, h);
      const label = scene.channelName || "Klassiq News";
      ctx.font = "700 46px Inter, system-ui, sans-serif";
      ctx.fillStyle = c.muted;
      ctx.textAlign = "center";
      ctx.fillText(label, w / 2, h * 0.36);
      if (scene.cta) {
        ctx.font = "800 72px Inter, system-ui, sans-serif";
        ctx.fillStyle = c.accent;
        const lines = wrapText(ctx, scene.cta, w - pad * 2);
        lines.slice(0, 2).forEach((line, i) => {
          ctx.fillText(line, w / 2, h * 0.45 + i * 90 + slide);
        });
      }
      ctx.font = "600 34px Inter, system-ui, sans-serif";
      ctx.fillStyle = c.muted;
      ctx.fillText("\u25cf  Subscribe  \u25cf  Follow  \u25cf  Share", w / 2, h * 0.72);
      ctx.textAlign = "left";
      break;
    }
  }

  ctx.restore();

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
    ctx.font = "600 40px Inter, system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const capLines = wrapText(ctx, narration, w - pad * 2 - 20);
    const shown = capLines.slice(0, 2);
    shown.forEach((line, i) => {
      ctx.fillText(line, w / 2, capY + capH / 2 - (shown.length - 1) * 24 + i * 48);
    });
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}