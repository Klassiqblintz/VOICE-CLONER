const INWORLD_BASE = "https://api.inworld.ai";
const INWORLD_TTS_BASE = "https://api.inworld.ai/v1/tts";

export interface InworldVoice {
  id: string;
  name: string;
  description?: string;
  language?: string;
  gender?: string;
  accent?: string;
  age?: string;
  useCase?: string;
  previewUrl?: string;
  isCloned: boolean;
  type: "instant" | "professional" | "designed";
  model?: string;
  stabilityMode?: "EXPRESSIVE" | "BALANCED" | "STABLE";
  tagline?: string;
  preview_file_url?: string;
  locales?: Array<{ locale: string; is_native: boolean }>;
  country?: string;
  is_pro?: boolean;
  access?: { type?: string; visibility?: string };
}

export interface InworldVoicesResponse {
  voices: InworldVoice[];
  hasMore: boolean;
  nextPageToken?: string;
}

export interface TTSRequest {
  text: string;
  voiceId: string;
  model?: "inworld-tts-2" | "inworld-tts-1.5-max" | "inworld-tts-1.5-mini";
  deliveryMode?: "STABLE" | "BALANCED" | "EXPRESSIVE";
  language?: string;
  outputFormat?: "mp3" | "pcm" | "wav" | "opus" | "mulaw" | "alaw";
  sampleRate?: number;
  temperature?: number;
  speed?: number;
}

export interface CloneVoiceRequest {
  sampleFile: File;
  voiceName: string;
  type: "instant" | "professional";
}

export interface DesignVoiceRequest {
  prompt: string;
  stabilityMode: "EXPRESSIVE" | "BALANCED" | "STABLE";
}

export interface DesignVoiceResponse {
  jobId: string;
  candidates: string[];
  status: "generating" | "completed" | "failed";
}

export interface RealtimeTTSRequest {
  text: string;
  voiceId: string;
  model: "inworld-tts-2" | "inworld-tts-1.5-max" | "inworld-tts-1.5-mini";
  deliveryMode?: "STABLE" | "BALANCED" | "EXPRESSIVE";
  language?: string;
  outputFormat?: "mp3" | "pcm" | "wav" | "opus" | "mulaw" | "alaw";
  sampleRate?: number;
  temperature?: number;
  speed?: number;
}

export interface CloneVoiceResponse {
  voiceId: string;
  jobId?: string;
  status: "pending" | "processing" | "completed" | "failed";
}

export class InworldApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly errorCode?: string
  ) {
    super(message);
    this.name = "InworldApiError";
  }
}

export function resolveInworldApiKey(userKey?: string): string {
  const key = userKey || process.env.INWORLD_API_KEY;
  if (!key) {
    throw new InworldApiError(
      "No Inworld API key configured. Add INWORLD_API_KEY to environment variables or set in settings.",
      500
    );
  }
  return key;
}

async function inworldFetch(path: string, init: RequestInit, apiKey: string): Promise<Response> {
  return fetch(`${INWORLD_BASE}${path}`, {
    ...init,
    headers: {
      "Authorization": `Basic ${btoa(`${apiKey}:`)}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    signal: AbortSignal.timeout(120_000),
  });
}

async function inworldError(res: Response): Promise<InworldApiError> {
  let detail = `Inworld API error (${res.status})`;
  let errorCode: string | undefined;
  try {
    const json = await res.json();
    if (json.message) detail = json.message;
    else if (json.error) detail = json.error;
    else if (json.detail) detail = json.detail;
    if (json.error_code) errorCode = json.error_code;
  } catch {
    const text = await res.text().catch(() => "");
    if (text) detail = text.slice(0, 300);
  }
  if (res.status === 401 || res.status === 403) {
    detail = "Inworld API key is invalid or unauthorized.";
  }
  return new InworldApiError(detail.length > 500 ? detail.slice(0, 500) : detail, res.status, errorCode);
}

/**
 * List available Inworld voices
 */
export async function listInworldVoices(
  apiKey: string,
  params?: {
    language?: string;
    gender?: string;
    type?: "instant" | "professional" | "designed";
    page?: number;
    pageSize?: number;
    isOwner?: boolean;
  }
): Promise<{ voices: InworldVoice[]; hasMore: boolean; nextPageToken?: string }> {
  const searchParams = new URLSearchParams();
  if (params?.language) searchParams.set("language", params.language);
  if (params?.gender) searchParams.set("gender", params.gender);
  if (params?.type) searchParams.set("type", params.type);
  if (params?.page) searchParams.set("page", String(params.page));
  if (params?.pageSize) searchParams.set("page_size", String(params.pageSize));
  if (params?.isOwner !== undefined) searchParams.set("is_owner", String(params.isOwner));

  const res = await inworldFetch(`/v1/voices?${searchParams.toString()}`, { method: "GET" }, apiKey);
  if (!res.ok) throw await inworldError(res);
  return res.json();
}

/**
 * Get a single Inworld voice by ID
 */
export async function getInworldVoice(apiKey: string, id: string): Promise<InworldVoice> {
  const res = await inworldFetch(`/v1/voices/${encodeURIComponent(id)}`, { method: "GET" }, apiKey);
  if (!res.ok) throw await inworldError(res);
  return res.json();
}

/**
 * Delete an Inworld voice
 */
export async function deleteInworldVoice(apiKey: string, id: string): Promise<void> {
  const res = await inworldFetch(`/v1/voices/${encodeURIComponent(id)}`, { method: "DELETE" }, apiKey);
  if (!res.ok) throw await inworldError(res);
}

/**
 * Clone a voice instantly (5-15 seconds)
 */
export async function cloneInworldVoice(
  apiKey: string,
  options: { sampleFile: File; voiceName: string; type: "instant" | "professional" }
): Promise<CloneVoiceResponse> {
  const form = new FormData();
  form.append("sample_file", options.sampleFile);
  form.append("voice_name", options.voiceName);
  form.append("type", options.type);

  const res = await fetch(`${INWORLD_BASE}/v1/voices/clone`, {
    method: "POST",
    headers: {
      "Authorization": `Basic ${btoa(`${resolveInworldApiKey(apiKey)}:`)}`,
    },
    body: form,
    signal: AbortSignal.timeout(180_000),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new InworldApiError(err.message || "Voice cloning failed", res.status);
  }
  return res.json();
}

/**
 * Design a voice from text prompt
 */
export async function designInworldVoice(
  apiKey: string,
  options: { prompt: string; stabilityMode: "EXPRESSIVE" | "BALANCED" | "STABLE" }
): Promise<DesignVoiceResponse> {
  const res = await inworldFetch("/v1/voices/design", {
    method: "POST",
    body: JSON.stringify({
      prompt: options.prompt,
      stability_mode: options.stabilityMode,
    }),
  }, apiKey);

  if (!res.ok) throw await inworldError(res);
  return res.json();
}

/**
 * Get voice design job status
 */
export async function getDesignJobStatus(
  apiKey: string,
  jobId: string
): Promise<{ status: string; voiceIds?: string[] }> {
  const res = await inworldFetch(`/v1/voices/design/${jobId}`, { method: "GET" }, apiKey);
  if (!res.ok) throw await inworldError(res);
  return res.json();
}

/**
 * Synthesize speech (REST - non-streaming)
 */
export async function synthesizeInworldTTS(
  apiKey: string,
  options: TTSRequest
): Promise<Blob> {
  const res = await inworldFetch("/v1/tts/synthesize", {
    method: "POST",
    body: JSON.stringify(options),
  }, apiKey);

  if (!res.ok) throw await inworldError(res);
  return res.blob();
}

/**
 * Stream TTS audio (HTTP streaming)
 */
export async function streamInworldTTS(
  apiKey: string,
  options: TTSRequest,
  onChunk: (chunk: Uint8Array) => void
): Promise<void> {
  const res = await inworldFetch("/v1/tts/synthesize:stream", {
    method: "POST",
    body: JSON.stringify(options),
  }, apiKey);

  if (!res.ok) throw await inworldError(res);

  const reader = res.body?.getReader();
  if (!reader) throw new InworldApiError("No response body", 500);

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) onChunk(value);
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Create a Realtime API session
 */
export async function createRealtimeSession(
  apiKey: string,
  config: {
    model: string;
    voice: string;
    ttsModel: "inworld-tts-2" | "inworld-tts-1.5-max" | "inworld-tts-1.5-mini";
    deliveryMode?: "STABLE" | "BALANCED" | "EXPRESSIVE";
    language?: string;
    tools?: Array<{ name: string; description: string; parameters: object }>;
    turnDetection?: { type: "semantic_vad"; eagerness: "low" | "medium" | "high" };
    instructions?: string;
  }
): Promise<{ sessionUrl: string; sessionId: string }> {
  const res = await inworldFetch("/v1/realtime/session", {
    method: "POST",
    body: JSON.stringify(config),
  }, apiKey);

  if (!res.ok) throw await inworldError(res);
  return res.json();
}

/**
 * Helper: Create multipart form for voice cloning
 */
export function createCloneFormData(file: File, voiceName: string, type: "instant" | "professional"): FormData {
  const form = new FormData();
  form.append("sample_file", file);
  form.append("voice_name", voiceName);
  form.append("type", type);
  return form;
}

/**
 * Helper: Get audio format MIME type
 */
export function getAudioMimeType(format: string): string {
  const mimeTypes: Record<string, string> = {
    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    opus: "audio/opus",
    flac: "audio/flac",
    mp4: "audio/mp4",
    m4a: "audio/mp4",
    webm: "audio/webm",
  };
  return mimeTypes[format.toLowerCase()] || "application/octet-stream";
}

/**
 * Available Inworld TTS models
 */
export const INWORLD_MODELS = [
  { id: "inworld-tts-2", name: "Realtime TTS-2", description: "Flagship model - best quality, steering, 200+ languages", languages: "200+", latency: "200ms" },
  { id: "inworld-tts-1.5-max", name: "Realtime TTS 1.5 Max", description: "High quality, maximum stability", languages: "15", latency: "200ms" },
  { id: "inworld-tts-1.5-mini", name: "Realtime TTS 1.5 Mini", description: "Ultra-fast, lowest latency", languages: "15", latency: "120ms" },
] as const;

/**
 * Available delivery modes for TTS-2
 */
export const DELIVERY_MODES = [
  { id: "STABLE", name: "Stable", description: "Most consistent, minimal pitch drift" },
  { id: "BALANCED", name: "Balanced", description: "Default - good balance of expressiveness and stability" },
  { id: "EXPRESSIVE", name: "Expressive", description: "Most creative, best for live conversation" },
] as const;

/**
 * Available stability modes for voice design
 */
export const STABILITY_MODES = [
  { id: "EXPRESSIVE", name: "Expressive", description: "Most creative, best for live conversation" },
  { id: "BALANCED", name: "Balanced", description: "Default - good balance of expressiveness and stability" },
  { id: "STABLE", name: "Stable", description: "Most consistent, best for professional deployments" },
] as const;

/**
 * Steering tags for TTS-2
 */
export const STEERING_TAGS = {
  emotion: ["Speak happily", "Speak sadly", "Speak angrily", "Speak excitedly", "Speak calmly", "Speak fearfully", "Speak surprised"],
  articulation: ["Speak clearly", "Speak slowly", "Speak quickly", "Whisper", "Shout"],
  volume: ["Speak loudly", "Speak softly"],
  pitch: ["Speak in a high pitch", "Speak in a low pitch"],
  speed: ["Speak faster", "Speak slower"],
  style: ["Speak formally", "Speak casually", "Speak like a storyteller", "Speak like a newscaster"],
  nonVerbal: ["[laugh]", "[sigh]", "[breathe]", "[clear_throat]", "[cough]", "[hmm]"],
} as const;

/**
 * Supported languages (ISO 639-1 codes)
 */
export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "it", name: "Italian", nativeName: "Italiano" },
  { code: "pt", name: "Portuguese", nativeName: "Português" },
  { code: "zh", name: "Chinese", nativeName: "中文" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "ko", name: "Korean", nativeName: "한국어" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "ar", name: "Arabic", nativeName: "العربية" },
  { code: "ru", name: "Russian", nativeName: "Русский" },
  { code: "tr", name: "Turkish", nativeName: "Türkçe" },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt" },
  { code: "th", name: "Thai", nativeName: "ไทย" },
  { code: "pl", name: "Polish", nativeName: "Polski" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia" },
  { code: "ms", name: "Malay", nativeName: "Bahasa Melayu" },
  { code: "tl", name: "Tagalog", nativeName: "Tagalog" },
  { code: "sv", name: "Swedish", nativeName: "Svenska" },
  { code: "no", name: "Norwegian", nativeName: "Norsk" },
  { code: "da", name: "Danish", nativeName: "Dansk" },
  { code: "fi", name: "Finnish", nativeName: "Suomi" },
  { code: "he", name: "Hebrew", nativeName: "עברית" },
  { code: "cs", name: "Czech", nativeName: "Čeština" },
  { code: "sk", name: "Slovak", nativeName: "Slovenčina" },
  { code: "hu", name: "Hungarian", nativeName: "Magyar" },
  { code: "ro", name: "Romanian", nativeName: "Română" },
  { code: "bg", name: "Bulgarian", nativeName: "Български" },
  { code: "hr", name: "Croatian", nativeName: "Hrvatski" },
  { code: "sr", name: "Serbian", nativeName: "Српски" },
  { code: "sl", name: "Slovenian", nativeName: "Slovenščina" },
  { code: "et", name: "Estonian", nativeName: "Eesti" },
  { code: "lv", name: "Latvian", nativeName: "Latviešu" },
  { code: "lt", name: "Lithuanian", nativeName: "Lietuvių" },
  { code: "el", name: "Greek", nativeName: "Ελληνικά" },
  { code: "uk", name: "Ukrainian", nativeName: "Українська" },
  { code: "ka", name: "Georgian", nativeName: "ქართული" },
  { code: "hy", name: "Armenian", nativeName: "Հայերեն" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "mr", name: "Marathi", nativeName: "मराठी" },
  { code: "ur", name: "Urdu", nativeName: "اردو" },
  { code: "fa", name: "Persian", nativeName: "فارسی" },
  { code: "sw", name: "Swahili", nativeName: "Kiswahili" },
  { code: "am", name: "Amharic", nativeName: "አማርኛ" },
  { code: "yo", name: "Yoruba", nativeName: "Yorùbá" },
  { code: "ig", name: "Igbo", nativeName: "Igbo" },
  { code: "ha", name: "Hausa", nativeName: "Hausa" },
  { code: "zu", name: "Zulu", nativeName: "isiZulu" },
  { code: "xh", name: "Xhosa", nativeName: "isiXhosa" },
  { code: "af", name: "Afrikaans", nativeName: "Afrikaans" },
  { code: "sq", name: "Albanian", nativeName: "Shqip" },
  { code: "eu", name: "Basque", nativeName: "Euskara" },
  { code: "ca", name: "Catalan", nativeName: "Català" },
  { code: "gl", name: "Galician", nativeName: "Galego" },
  { code: "is", name: "Icelandic", nativeName: "Íslenska" },
  { code: "ga", name: "Irish", nativeName: "Gaeilge" },
  { code: "mt", name: "Maltese", nativeName: "Malti" },
  { code: "cy", name: "Welsh", nativeName: "Cymraeg" },
  { code: "eu", name: "Basque", nativeName: "Euskara" },
] as const;

/**
 * Get language label from code
 */
export function getLanguageLabel(code: string): string {
  const lang = SUPPORTED_LANGUAGES.find(l => l.code === code);
  return lang ? lang.name : code;
}

/**
 * Get language native name from code
 */
export function getLanguageNativeName(code: string): string {
  const lang = SUPPORTED_LANGUAGES.find(l => l.code === code);
  return lang ? lang.nativeName : code;
}