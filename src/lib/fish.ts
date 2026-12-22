const FISH_BASE = "https://api.fish.audio";

export interface FishVoiceModel {
  _id: string;
  title: string;
  description?: string | null;
  state: string;
  visibility?: string;
}

export interface TTSOptions {
  text: string;
  referenceId?: string;
  speed?: number;
  volume?: number;
  normalizeLoudness?: boolean;
  normalize?: boolean;
  model?: "s2.1-pro" | "s2.1-pro-free" | "s2-pro" | "s1";
  format?: "mp3" | "wav" | "pcm" | "opus";
  latency?: "low" | "normal" | "balanced";
  temperature?: number;
  mp3Bitrate?: number;
}

export function resolveFishApiKey(userFishKey?: string | null): string {
  if (userFishKey?.trim()) return userFishKey.trim();
  const envKey = process.env.FISH_API_KEY;
  if (!envKey) {
    throw new FishAuthError("No Fish Audio API key configured. Add FISH_API_KEY to .env.local or set your own key in Settings.");
  }
  return envKey;
}

export class FishAuthError extends Error {}
export class FishApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "FishApiError";
  }
}

export async function createFishVoiceModel(opts: {
  apiKey: string;
  title: string;
  description?: string;
  audioFile: File;
}): Promise<FishVoiceModel> {
  const form = new FormData();
  form.append("type", "tts");
  form.append("title", opts.title);
  if (opts.description) form.append("description", opts.description);
  form.append("visibility", "private");
  form.append("train_mode", "fast");
  form.append("enhance_audio_quality", "true");
  form.append("voices", opts.audioFile);

  // Fish's /model endpoint can hang for minutes while overloaded; the
  // Cloudflare edge in front of it gives up at ~100s (HTTP 524). Fail fast
  // with a clear message and retry once so a transient busy window passes.
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${FISH_BASE}/model`, {
        method: "POST",
        headers: { Authorization: `Bearer ${opts.apiKey}` },
        body: form,
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      // Fetch aborted — Fish never responded within 60s.
      await new Promise((r) => setTimeout(r, 15_000));
      continue;
    }

    if (res.ok) return res.json();
    lastError = await fishError(res);

    if (lastError instanceof FishApiError && (lastError.status === 429 || lastError.status === 524)) {
      await new Promise((r) => setTimeout(r, 15_000));
      continue;
    }
    throw lastError;
  }

  throw (
    lastError ??
    new FishApiError(
      "Fish Audio is overloaded right now — cloning timed out. Wait a minute and try again.",
      524
    )
  );
}

export async function generateSpeech(opts: { apiKey: string } & TTSOptions): Promise<Response> {
  const payload: Record<string, unknown> = {
    text: opts.text,
    format: opts.format ?? "mp3",
    latency: opts.latency ?? "normal",
    normalize: opts.normalize ?? true,
  };

  if (opts.temperature !== undefined) payload.temperature = opts.temperature;
  if (opts.mp3Bitrate !== undefined) payload.mp3_bitrate = opts.mp3Bitrate;
  if (opts.referenceId) payload.reference_id = opts.referenceId;

  if (opts.speed !== undefined || opts.volume !== undefined || opts.normalizeLoudness !== undefined) {
    payload.prosody = {
      ...(opts.speed !== undefined ? { speed: opts.speed } : {}),
      ...(opts.volume !== undefined ? { volume: opts.volume } : {}),
      ...(opts.normalizeLoudness !== undefined
        ? { normalize_loudness: opts.normalizeLoudness }
        : {}),
    };
  }

  return fetch(`${FISH_BASE}/v1/tts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      "Content-Type": "application/json",
      model: opts.model ?? "s2.1-pro",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(90_000),
  });
}

async function fishError(res: Response): Promise<Error> {
  if (res.status === 524) {
    return new FishApiError(
      "Fish Audio is overloaded right now — cloning timed out. Wait a minute and try again.",
      524
    );
  }
  if (res.status === 429) {
    return new FishApiError(
      "Fish Audio rate limit reached — another clone may still be training on this key. Wait a minute and try again.",
      429
    );
  }
  let detail = `Fish Audio API error (${res.status})`;
  try {
    const json = await res.json();
    if (json.message) detail = json.message;
    else if (json.error) detail = typeof json.error === "string" ? json.error : JSON.stringify(json.error);
  } catch {
    detail = `Fish Audio API error (${res.status}) — Fish Audio may be temporarily unavailable`;
  }
  if (res.status === 401 || res.status === 403) {
    return new FishAuthError(detail);
  }
  return new FishApiError(detail, res.status);
}