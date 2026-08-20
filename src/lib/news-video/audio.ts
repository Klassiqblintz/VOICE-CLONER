import type { Storyboard, Voice, Scene } from "@/lib/news-video/types";

export async function fetchVoices(): Promise<Voice[]> {
  const resp = await fetch("/api/news-video/voices");
  if (!resp.ok) throw new Error("Failed to load voices");
  const data = await resp.json();
  return data.voices || [];
}

export interface TtsPerSceneResult {
  sceneIndex: number;
  dataUrl: string;
  durationSec: number;
}

export async function synthesizeSceneAudio(
  scene: Scene,
  voiceId: string,
  speed: number
): Promise<{ dataUrl: string; durationSec: number }> {
  const text = scene.voice?.text || scene.headline || "";
  if (!text) return { dataUrl: "", durationSec: scene.duration };

  const resp = await fetch("/api/news-video/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voiceId, speed }),
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.error || "TTS failed");
  }
  const data = await resp.json();
  const audioBase64: string = data.audioBase64;
  const mimeType: string = data.mimeType || "audio/mpeg";
  const durationSec: number = data.duration || scene.duration;

  const dataUrl = `data:${mimeType};base64,${audioBase64}`;
  return { dataUrl, durationSec };
}

export async function synthesizeAllScenes(
  storyboard: Storyboard,
  voiceId: string,
  speed: number,
  onScene?: (index: number, total: number) => void
): Promise<TtsPerSceneResult[]> {
  const results: TtsPerSceneResult[] = [];
  for (let i = 0; i < storyboard.scenes.length; i++) {
    onScene?.(i + 1, storyboard.scenes.length);
    const { dataUrl, durationSec } = await synthesizeSceneAudio(storyboard.scenes[i], voiceId, speed);
    results.push({ sceneIndex: i, dataUrl, durationSec });
    storyboard.scenes[i].voice = {
      ...storyboard.scenes[i].voice,
      text: storyboard.scenes[i].voice?.text || storyboard.scenes[i].headline || "",
      audioUrl: dataUrl,
      duration: Math.max(durationSec, 1),
    };
  }
  return results;
}