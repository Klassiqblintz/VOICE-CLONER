import type { Voice, TtsResponse } from "@/lib/news-video/types";

const FISH_API_KEY = process.env.FISH_API_KEY;
const FISH_BASE = "https://api.fish.audio";

const EDGE_TTS_VOICES: Voice[] = [
  { id: "en-US-GuyNeural", name: "Guy (US Male)", isCloned: false },
  { id: "en-US-AriaNeural", name: "Aria (US Female)", isCloned: false },
  { id: "en-US-JennyNeural", name: "Jenny (US Female)", isCloned: false },
  { id: "en-GB-RyanNeural", name: "Ryan (UK Male)", isCloned: false },
  { id: "en-GB-SoniaNeural", name: "Sonia (UK Female)", isCloned: false },
  { id: "en-AU-WilliamNeural", name: "William (AU Male)", isCloned: false },
];

export async function listFishVoices(): Promise<Voice[]> {
  if (!FISH_API_KEY) return [];
  try {
    const resp = await fetch(`${FISH_BASE}/v1/voices`, {
      headers: { Authorization: `Bearer ${FISH_API_KEY}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    const items = Array.isArray(data) ? data : data?.data || [];
    return items
      .filter((v: Record<string, unknown>) => v?.id && (v?.is_public === true || v?.owner_id))
      .map((v: Record<string, unknown>) => ({
        id: String(v.id),
        name: String(v.title || v.name || v.id),
        description: typeof v.description === "string" ? v.description : undefined,
        isCloned: true,
      }))
      .slice(0, 40);
  } catch (e) {
    console.error("Fish voices error:", e);
    return [];
  }
}

export async function listVoices(): Promise<Voice[]> {
  const fish = await listFishVoices();
  return [...fish, ...EDGE_TTS_VOICES];
}

async function fishTts(text: string, voiceId: string, speed: number): Promise<TtsResponse> {
  const resp = await fetch(`${FISH_BASE}/v1/tts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${FISH_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text,
      reference_id: voiceId,
      format: "mp3",
      speed,
      streaming: false,
    }),
    signal: AbortSignal.timeout(60000),
  });

  if (!resp.ok) {
    const err = await resp.text();
    console.error("Fish TTS error:", resp.status, err.slice(0, 300));
    throw new Error(`TTS failed (${resp.status})`);
  }

  const contentType = resp.headers.get("content-type") || "audio/mpeg";
  const buf = Buffer.from(await resp.arrayBuffer());
  const duration = estimateMp3Duration(buf);

  return {
    audioBase64: buf.toString("base64"),
    mimeType: contentType.split(";")[0],
    duration,
  };
}

async function edgeTts(text: string, voiceId: string, speed: number): Promise<TtsResponse> {
  const { EdgeTTS } = await import("node-edge-tts");
  const { mkdtemp, readFile, rm } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");

  const dir = await mkdtemp(join(tmpdir(), "nvt-"));
  const audioPath = join(dir, "audio.mp3");
  const tts = new EdgeTTS({
    voice: voiceId,
    lang: "en-US",
    outputFormat: "audio-24khz-96kbitrate-mono-mp3",
    rate: `${Math.round((speed - 1) * 40)}%`,
    pitch: "+0Hz",
    volume: "+0%",
  });

  try {
    await tts.ttsPromise(text, audioPath);
    const buf = await readFile(audioPath);
    if (buf.length === 0) throw new Error("Edge TTS returned empty audio");
    return {
      audioBase64: buf.toString("base64"),
      mimeType: "audio/mpeg",
      duration: estimateMp3Duration(buf),
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function estimateMp3Duration(buf: Buffer): number {
  try {
    const sampleRateMatch = buf.subarray(0, 64).toString("latin1").match(/Info(.....)/);
    if (sampleRateMatch) {
      const info = sampleRateMatch[0];
      const sampleRate = parseInt(info.slice(4, 9).split("").map((c) => c.charCodeAt(0) ^ 0x55).join("")) || 44100;
      return Math.round(buf.length / (sampleRate * 0.125));
    }
  } catch {
    /* fall through */
  }
  return Math.round(buf.length / 16000);
}

export async function synthesizeTts(text: string, voiceId: string, speed = 1): Promise<TtsResponse> {
  const isEdgeVoice = voiceId.includes("Neural");
  if (isEdgeVoice) {
    return edgeTts(text, voiceId, speed);
  }
  if (!FISH_API_KEY) throw new Error("FISH_API_KEY is not configured");
  return fishTts(text, voiceId, speed);
}