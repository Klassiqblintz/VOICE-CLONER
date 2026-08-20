import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";
import { drawFrame } from "@/lib/news-video/draw";
import type { Storyboard, Scene } from "@/lib/news-video/types";

export interface RenderOptions {
  width?: number;
  height?: number;
  fps?: number;
  onProgress?: (pct: number, stage: string) => void;
  onLog?: (msg: string) => void;
}

export interface SceneAudio {
  sceneIndex: number;
  dataUrl: string; // base64 audio (mp3/wav) for the scene narration
  durationSec: number; // exact duration of the audio
}

let ffmpegInstance: FFmpeg | null = null;
let loaded = false;

export async function getFFmpeg(): Promise<FFmpeg> {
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

export async function resetFFmpeg(): Promise<void> {
  if (ffmpegInstance) {
    try {
      ffmpegInstance.terminate();
    } catch {
      /* ignore */
    }
    ffmpegInstance = null;
    loaded = false;
  }
}

function dimsForAspect(ratio: string, baseWidth: number): { width: number; height: number } {
  if (ratio === "16:9") return { width: baseWidth, height: Math.round(baseWidth * (9 / 16)) };
  if (ratio === "1:1") return { width: baseWidth, height: baseWidth };
  return { width: Math.round(baseWidth * (9 / 16)), height: baseWidth }; // 9:16
}

async function loadImage(url: string, onLog?: (m: string) => void): Promise<HTMLImageElement | null> {
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = url;
    await img.decode();
    return img;
  } catch (e) {
    onLog?.(`Skipping background image: ${e instanceof Error ? e.message : "load failed"}`);
    return null;
  }
}

async function loadVideo(url: string, onLog?: (m: string) => void): Promise<HTMLVideoElement | null> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    const videoUrl = URL.createObjectURL(blob);
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.src = videoUrl;
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("video load failed"));
      video.load();
    });
    return video;
  } catch (e) {
    onLog?.(`Skipping avatar video: ${e instanceof Error ? e.message : "load failed"}`);
    return null;
  }
}

export async function renderNewsVideo(
  storyboard: Storyboard,
  opts: RenderOptions = {}
): Promise<Blob> {
  const fps = opts.fps || storyboard.fps || 24;
  const { width: w, height: h } = dimsForAspect(storyboard.aspectRatio || "9:16", opts.width || 1080);

  opts.onLog?.("Loading ffmpeg core…");
  const ffmpeg = await getFFmpeg();
  ffmpeg.on("log", ({ message }) => opts.onLog?.(message));
  ffmpeg.on("progress", ({ progress }) => opts.onProgress?.(Math.round(progress * 100), "rendering"));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D not available");

  // Preload background images for scenes that reference an image asset
  const bgImages: (HTMLImageElement | null)[] = [];
  for (const scene of storyboard.scenes) {
    const asset = scene.background;
    if (asset && asset.kind === "image") {
      bgImages.push(await loadImage(asset.url, opts.onLog));
    } else {
      bgImages.push(null);
    }
  }

  let avatarImage: HTMLImageElement | null = null;
  if (storyboard.avatar?.imageUrl) {
    avatarImage = await loadImage(storyboard.avatar.imageUrl, opts.onLog);
  }

  let avatarVideo: HTMLVideoElement | null = null;
  if (storyboard.avatar?.videoUrl) {
    avatarVideo = await loadVideo(storyboard.avatar.videoUrl, opts.onLog);
    if (avatarVideo) {
      if (storyboard.avatar.videoLoop) avatarVideo.loop = true;
      avatarVideo.play().catch(() => {});
    }
  }

  // Preload voice audio for each scene (if not already fetched client-side)
  const sceneAudios: SceneAudio[] = [];
  for (const scene of storyboard.scenes) {
    if (scene.voice?.audioUrl) {
      try {
        const resp = await fetch(scene.voice.audioUrl);
        const blob = await resp.blob();
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result));
          reader.readAsDataURL(blob);
        });
        sceneAudios.push({
          sceneIndex: storyboard.scenes.indexOf(scene),
          dataUrl,
          durationSec: scene.voice.duration || 3,
        });
      } catch {
        // no audio for this scene
      }
    }
  }

  const totalFrames = storyboard.scenes.reduce((a, s) => a + Math.round(s.duration * fps), 0);
  let frameIndex = 0;

  // Build a single raw video from all scene frames
  // We render scene-by-scene to keep memory bounded.
  const renderedParts: string[] = [];

  for (let si = 0; si < storyboard.scenes.length; si++) {
    const scene: Scene = storyboard.scenes[si];
    const sceneFrames = Math.round(scene.duration * fps);
    const inputName = `scene${si}.yuv`;
    const outputName = `scene${si}.mp4`;

    // Write raw frames for this scene into ffmpeg's virtual FS
    // Use 420 planar format: width*height*3/2 bytes per frame
    const frameSize = (w * h * 3) / 2;
    const allFrames = new Uint8Array(sceneFrames * frameSize);
    const yuv = new Uint8Array(frameSize);

    for (let f = 0; f < sceneFrames; f++) {
      drawFrame(ctx, {
        storyboard,
        scene,
        sceneIndex: si,
        totalScenes: storyboard.scenes.length,
        frame: f,
        fps,
        width: w,
        height: h,
        backgroundImage: bgImages[si],
        avatarImage,
        avatarVideo,
        avatarVideoChromaKey: !!storyboard.avatar?.chromaKey,
      });
      convertRGBAtoYUV420(ctx.getImageData(0, 0, w, h).data, yuv, w, h);
      allFrames.set(yuv, f * frameSize);

      frameIndex++;
      const pct = Math.round((frameIndex / totalFrames) * 100);
      opts.onProgress?.(Math.min(95, pct), "rendering");
      if (f % 10 === 0) {
        await new Promise((r) => setTimeout(r, 0)); // yield to UI
      }
    }

    await ffmpeg.writeFile(inputName, allFrames);
    await ffmpeg.exec([
      "-f", "rawvideo",
      "-pix_fmt", "yuv420p",
      "-s", `${w}x${h}`,
      "-r", String(fps),
      "-i", inputName,
      "-an",
      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", "23",
      "-pix_fmt", "yuv420p",
      outputName,
    ]);
    await ffmpeg.deleteFile(inputName);
    renderedParts.push(outputName);
  }

  // Concatenate scene videos into one silent video
  const concatList = "list.txt";
  await ffmpeg.writeFile(concatList, renderedParts.map((p) => `file '${p}'`).join("\n"));
  await ffmpeg.exec(["-f", "concat", "-safe", "0", "-i", concatList, "-c", "copy", "silent.mp4"]);

  // ---- Audio assembly ----
  // 1. Write per-scene narration clips and record their scene-start offsets
  const narrationInputs: string[] = [];
  const narrationIdxByScene: number[] = []; // scene index -> audio input index
  const sceneStarts: number[] = []; // scene index -> start time (sec)
  let runningStart = 0;
  for (const scene of storyboard.scenes) {
    sceneStarts.push(runningStart);
    runningStart += scene.duration;
  }
  const totalSilence = runningStart;

  for (let si = 0; si < storyboard.scenes.length; si++) {
    const audio = sceneAudios.find((a) => a.sceneIndex === si);
    if (!audio) continue;
    const audioName = `voice${si}.mp3`;
    const dataUrl = audio.dataUrl;
    const base64 = dataUrl.split(",")[1] || "";
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    await ffmpeg.writeFile(audioName, bytes);
    narrationInputs.push(`-i`, audioName);
    narrationIdxByScene.push(si);
  }

  const narrationCount = narrationInputs.length / 2;

  if (narrationCount > 0) {
    // Audio input indexes: 0..narrationCount-1 = narration; narrationCount = music (if any); last = silent.mp4
    const musicInputIdx = narrationCount;
    const videoInputIdx = narrationCount + (storyboard.music?.url ? 1 : 0);

    const filters: string[] = [];
    // Place each narration at its scene's start offset
    for (let k = 0; k < narrationCount; k++) {
      const sceneIdx = narrationIdxByScene[k];
      const offsetMs = Math.round(sceneStarts[sceneIdx] * 1000);
      filters.push(`[${k}:a]adelay=${offsetMs}|${offsetMs},apad[a${k}]`);
    }
    // Mix narrations (they don't overlap, amix with normalize=0 keeps levels)
    if (narrationCount === 1) {
      filters.push(`[a0]anull[mix]`);
    } else {
      const inputs = narrationIdxByScene.map((_, k) => `[a${k}]`).join("");
      filters.push(`${inputs}amix=inputs=${narrationCount}:normalize=0[mix]`);
    }
    filters.push(`[mix]atrim=0:${totalSilence}[aout]`);

    const finalArgs: string[] = [
      ...narrationInputs,
      "-i", "silent.mp4",
    ];
    let inputForMap = videoInputIdx; // index of silent.mp4 among -i inputs

    if (storyboard.music?.url) {
      // Try to attach music as an extra audio input
      const musicName = "music.mp3";
      let hasMusic = false;
      try {
        const resp = await fetch(storyboard.music.url);
        if (resp.ok) {
          const blob = await resp.blob();
          const bytes = new Uint8Array(await blob.arrayBuffer());
          await ffmpeg.writeFile(musicName, bytes);
          hasMusic = true;
        }
      } catch {
        hasMusic = false;
      }
      if (hasMusic) {
        // Insert music input before silent.mp4
        finalArgs.splice(-1, 0, "-i", musicName);
        inputForMap = videoInputIdx; // silent.mp4 stays last
        const filtersIdx = filters.indexOf(`[mix]atrim=0:${totalSilence}[aout]`);
        const musicFilter = `[${musicInputIdx}:a]volume=0.16,atrim=0:${totalSilence},asetpts=N/SR/TB[m_bg]`;
        const mixFilter = `[mix][m_bg]amix=inputs=2:duration=first:dropout_transition=0,atrim=0:${totalSilence}[aout]`;
        filters.splice(filtersIdx, 1, musicFilter, mixFilter);
      }
    }

    finalArgs.push(
      "-filter_complex", filters.join(";"),
      "-map", "[aout]",
      "-map", `${inputForMap}:v:0`,
      "-c:v", "copy",
      "-c:a", "aac",
      "-b:a", "192k",
      "-shortest",
      "final.mp4"
    );

    await ffmpeg.exec(finalArgs);
  } else {
    // No narration - just re-container the silent video
    await ffmpeg.exec(["-i", "silent.mp4", "-c", "copy", "final.mp4"]);
  }

  // Cleanup
  for (const p of renderedParts) {
    try { await ffmpeg.deleteFile(p); } catch { /* ignore */ }
  }
  try { await ffmpeg.deleteFile("silent.mp4"); } catch { /* ignore */ }

  opts.onProgress?.(100, "finalizing");

  const data = await ffmpeg.readFile("final.mp4");
  try { await ffmpeg.deleteFile("final.mp4"); } catch { /* ignore */ }

  const arr = data instanceof Uint8Array ? data : new TextEncoder().encode(data);
  const blob = new Blob([new Uint8Array(arr)], { type: "video/mp4" });
  return blob;
}

function convertRGBAtoYUV420(rgba: Uint8ClampedArray, out: Uint8Array, w: number, h: number) {
  const size = w * h;
  let yIndex = 0;
  let uvIndex = size;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const idx = (j * w + i) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const y = (0.299 * r + 0.587 * g + 0.114 * b) | 0;
      out[yIndex++] = y;
      if (j % 2 === 0 && i % 2 === 0) {
        const u = ((-0.169 * r - 0.331 * g + 0.5 * b + 128)) | 0;
        const v = ((0.5 * r - 0.419 * g - 0.081 * b + 128)) | 0;
        out[uvIndex++] = u;
        out[uvIndex++] = v;
      }
    }
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}