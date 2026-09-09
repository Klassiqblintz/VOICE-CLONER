const INWORLD_BASE = "https://api.inworld.ai";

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
  deliveryMode?: "STABLE" | "BALANCED" | "EXPRESSIVE" | "CREATIVE";
  language?: string;
  outputFormat?: "mp3" | "pcm" | "wav" | "opus" | "mulaw" | "alaw" | "flac";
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

export interface DesignPreviewVoice {
  voiceId: string;
  previewText?: string;
  previewAudio?: string;
}

export interface DesignVoiceResponse {
  jobId: string;
  candidates: string[];
  previews: DesignPreviewVoice[];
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

/**
 * Fetch helper for the Inworld API.
 * The Portal API key is already base64-encoded, so it is sent as-is:
 * `Authorization: Basic <key>`
 */
async function inworldFetch(path: string, init: RequestInit, apiKey: string): Promise<Response> {
  return fetch(`${INWORLD_BASE}${path}`, {
    ...init,
    headers: {
      "Authorization": `Basic ${apiKey}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    signal: init.signal ?? AbortSignal.timeout(120_000),
  });
}

/**
 * Inworld's realtime signaling/ICE endpoints authenticate with the API key as a
 * Bearer token (see the WebRTC transport docs).
 */
async function inworldBearerFetch(path: string, init: RequestInit, apiKey: string): Promise<Response> {
  return fetch(`${INWORLD_BASE}${path}`, {
    ...init,
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    signal: init.signal ?? AbortSignal.timeout(30_000),
  });
}

async function inworldError(res: Response): Promise<InworldApiError> {
  let detail = `Inworld API error (${res.status})`;
  let errorCode: string | undefined;
  try {
    const json = await res.json();

    const asString = (v: unknown): string | undefined =>
      typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : undefined;

    const nested = (v: unknown): string | undefined => {
      if (Array.isArray(v) && v.length === 1) {
        if (typeof v[0] === "string") return v[0];
        if (typeof v[0] === "object" && v[0] !== null) return nested(v[0]);
      }
      if (v && typeof v === "object") {
        const obj = v as Record<string, unknown>;
        return asString(obj.message) ?? asString(obj.detail) ?? asString(obj.error_code);
      }
      return undefined;
    };

    detail =
      asString(json.message) ??
      asString(json.detail) ??
      asString(json.error_code) ??
      nested(json.error) ??
      asString(json.error) ??
      detail;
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

const DEFAULT_LANG_CODE = "AUTO";
const DEFAULT_DESIGN_PREVIEW =
  "This is a sample of my newly designed voice, crafted just for you. I hope you enjoy the natural tone and clarity it brings to every conversation.";

const LANG_CODE_MAP: Record<string, string> = {
  en: "EN_US", es: "ES_ES", fr: "FR_FR", de: "DE_DE", it: "IT_IT", pt: "PT_PT",
  zh: "ZH_CN", ja: "JA_JP", ko: "KO_KR", hi: "HI_IN", ar: "AR_SA", ru: "RU_RU",
  tr: "TR_TR", vi: "VI_VN", th: "TH_TH", pl: "PL_PL", nl: "NL_NL", id: "ID_ID",
  ms: "MS_MY", sv: "SV_SE", no: "NB_NO", da: "DA_DK", fi: "FI_FI", he: "HE_IL",
  cs: "CS_CZ", sk: "SK_SK", hu: "HU_HU", ro: "RO_RO", bg: "BG_BG", hr: "HR_HR",
  sr: "SR_RS", sl: "SL_SI", et: "ET_EE", lv: "LV_LV", lt: "LT_LT", el: "EL_GR",
  uk: "UK_UA", ka: "KA_GE", hy: "HY_AM", bn: "BN_BD", ta: "TA_IN", te: "TE_IN",
  gu: "GU_IN", kn: "KN_IN", ml: "ML_IN", mr: "MR_IN", ur: "UR_PK", fa: "FA_IR",
  sw: "SW_KE", am: "AM_ET", yo: "YO_NG", ig: "IG_NG", ha: "HA_NG", zu: "ZU_ZA",
  xh: "XH_ZA", af: "AF_ZA", sq: "SQ_AL", eu: "EU_ES", ca: "CA_ES", gl: "GL_ES",
  is: "IS_IS", ga: "GA_IE", mt: "MT_MT", cy: "CY_GB",
};

function toLangCode(code?: string): string {
  if (!code) return DEFAULT_LANG_CODE;
  return LANG_CODE_MAP[code.toLowerCase().trim()] ?? DEFAULT_LANG_CODE;
}

interface RawInworldVoice {
  voiceId?: string;
  name?: string;
  displayName?: string;
  description?: string;
  langCode?: string;
  languageCode?: string;
  promptLanguages?: string[];
  gender?: string;
  ageGroup?: string;
  age?: string;
  source?: string;
  starCount?: number;
  preview_url?: string;
  preview_file_url?: string;
  is_pro?: boolean;
  tags?: string[];
  categories?: string[];
}

function mapInworldVoice(v: RawInworldVoice): InworldVoice {
  const source = (v.source ?? "").toUpperCase();
  const type: InworldVoice["type"] = source === "DESIGN" ? "designed" : "instant";
  const preview = v.preview_file_url ?? v.preview_url;
  const langCode = (v.langCode ?? v.languageCode ?? "").toLowerCase().replace("_", "-");
  return {
    id: v.voiceId ?? v.name ?? "",
    name: v.displayName ?? v.name ?? v.voiceId ?? "",
    description: v.description ?? undefined,
    language: langCode || undefined,
    gender: v.gender || undefined,
    age: v.ageGroup ?? v.age ?? undefined,
    previewUrl: preview,
    isCloned: source === "IVC" || source === "DESIGN",
    type,
    tagline: v.description,
    preview_file_url: preview,
    is_pro: v.is_pro,
    locales: v.promptLanguages?.map((l) => ({ locale: l, is_native: true })) ?? undefined,
    access: v.categories?.length ? { type: v.categories[0] } : undefined,
  };
}

function extractDesignPreviews(json: unknown): DesignPreviewVoice[] {
  if (!json || typeof json !== "object") return [];
  const j = json as Record<string, unknown>;
  const raw = Array.isArray(j.previewVoices) ? (j.previewVoices as unknown[]) : [];
  if (raw.length === 0) return [];

  return raw
    .map((p): DesignPreviewVoice | null => {
      if (!p || typeof p !== "object") return null;
      const o = p as Record<string, unknown>;
      const voiceId = String(o.voiceId ?? o.id ?? "").trim();
      if (!voiceId) return null;
      return {
        voiceId,
        previewText: typeof o.previewText === "string" ? o.previewText : undefined,
        previewAudio: typeof o.previewAudio === "string" ? o.previewAudio : undefined,
      };
    })
    .filter((p): p is DesignPreviewVoice => p !== null);
}

const AUDIO_ENCODING_MAP: Record<string, string> = {
  mp3: "MP3",
  wav: "WAV",
  pcm: "PCM",
  flac: "FLAC",
  opus: "OGG_OPUS",
  ogg: "OGG_OPUS",
  mulaw: "MULAW",
  alaw: "ALAW",
};

function buildTTSBody(options: TTSRequest): Record<string, unknown> {
  const audioConfig: Record<string, unknown> = {
    audioEncoding: AUDIO_ENCODING_MAP[options.outputFormat ?? "mp3"] ?? "MP3",
  };
  if (options.sampleRate) audioConfig.sampleRateHertz = options.sampleRate;
  if (options.speed && options.speed !== 1) audioConfig.speakingRate = options.speed;

  const body: Record<string, unknown> = {
    text: options.text,
    voiceId: options.voiceId,
    modelId: options.model ?? "inworld-tts-2",
    audioConfig,
  };
  if (options.deliveryMode) {
    // The real API uses CREATIVE instead of EXPRESSIVE (kept for UI compatibility)
    body.deliveryMode = options.deliveryMode === "EXPRESSIVE" ? "CREATIVE" : options.deliveryMode;
  }
  if (options.temperature !== undefined && options.temperature !== null && !Number.isNaN(options.temperature)) {
    body.temperature = options.temperature;
  }
  return body;
}

/**
 * List available Inworld voices
 * Endpoint: GET /voices/v1/voices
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
    nextPageToken?: string;
  }
): Promise<{ voices: InworldVoice[]; hasMore: boolean; nextPageToken?: string }> {
  const searchParams = new URLSearchParams();
  searchParams.set("pageSize", String(Math.min(params?.pageSize ?? 20, 2000)));
  if (params?.nextPageToken) searchParams.set("pageToken", params.nextPageToken);

  const filters: string[] = [];
  if (params?.language) filters.push(`lang_code = "${params.language}"`);
  if (params?.gender) filters.push(`gender = "${params.gender}"`);
  if (params?.type === "designed") {
    filters.push(`source = "DESIGN"`);
  } else if (params?.type) {
    filters.push(`source = "IVC"`);
  } else if (params?.isOwner === true) {
    filters.push(`source = "IVC"`);
  }
  if (params?.isOwner === false) filters.push(`community = "true"`);
  if (filters.length > 0) searchParams.set("filter", filters.join(" AND "));

  const res = await inworldFetch(`/voices/v1/voices?${searchParams.toString()}`, { method: "GET" }, apiKey);
  if (!res.ok) throw await inworldError(res);
  const json = (await res.json()) as { voices?: RawInworldVoice[]; nextPageToken?: string };
  const voices = (json.voices ?? []).map((v) => mapInworldVoice(v)).filter((v) => v.id);
  return {
    voices,
    hasMore: Boolean(json.nextPageToken && voices.length > 0),
    nextPageToken: json.nextPageToken ?? undefined,
  };
}

/**
 * Get a single Inworld voice by ID
 * Endpoint: GET /voices/v1/voices/{voiceId}
 */
export async function getInworldVoice(apiKey: string, id: string): Promise<InworldVoice> {
  const res = await inworldFetch(`/voices/v1/voices/${encodeURIComponent(id)}`, { method: "GET" }, apiKey);
  if (!res.ok) throw await inworldError(res);
  const json = (await res.json()) as RawInworldVoice;
  return mapInworldVoice(json);
}

/**
 * Delete an Inworld voice
 * Endpoint: DELETE /voices/v1/voices/{voiceId}
 */
export async function deleteInworldVoice(apiKey: string, id: string): Promise<void> {
  const res = await inworldFetch(`/voices/v1/voices/${encodeURIComponent(id)}`, { method: "DELETE" }, apiKey);
  if (!res.ok) throw await inworldError(res);
}

/**
 * Clone a voice instantly
 * Endpoint: POST /voices/v1/voices:clone
 * The Inworld API currently only supports instant cloning; `type` is kept for UI compat.
 */
export async function cloneInworldVoice(
  apiKey: string,
  options: { sampleFile: File; voiceName: string; type: "instant" | "professional" }
): Promise<CloneVoiceResponse> {
  const audioData = Buffer.from(await options.sampleFile.arrayBuffer()).toString("base64");

  const res = await fetch(`${INWORLD_BASE}/voices/v1/voices:clone`, {
    method: "POST",
    headers: {
      "Authorization": `Basic ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      displayName: options.voiceName,
      langCode: DEFAULT_LANG_CODE,
      voiceSamples: [{ audioData }],
      audioProcessingConfig: { removeBackgroundNoise: true },
    }),
    signal: AbortSignal.timeout(180_000),
  });

  if (!res.ok) throw await inworldError(res);
  const json = (await res.json()) as { voice?: { voiceId?: string; id?: string } };
  const voice = (json.voice ?? json) as { voiceId?: string; id?: string };
  return { voiceId: voice.voiceId ?? voice.id ?? "", status: "completed" };
}

/**
 * Design a voice from a text prompt (synchronous)
 * Endpoint: POST /voices/v1/voices:design
 */
export async function designInworldVoice(
  apiKey: string,
  options: { prompt: string; stabilityMode: "EXPRESSIVE" | "BALANCED" | "STABLE" }
): Promise<DesignVoiceResponse> {
  const res = await inworldFetch("/voices/v1/voices:design", {
    method: "POST",
    body: JSON.stringify({
      designPrompt: options.prompt,
      langCode: DEFAULT_LANG_CODE,
      previewText: DEFAULT_DESIGN_PREVIEW,
      voiceDesignConfig: { numberOfSamples: 2 },
    }),
  }, apiKey);

  if (!res.ok) throw await inworldError(res);
  const json = await res.json();
  const previews = extractDesignPreviews(json);
  const candidates = previews.map((p) => p.voiceId);
  return {
    jobId: "",
    candidates,
    previews,
    status: candidates.length > 0 ? "completed" : "generating",
  };
}

/**
 * Publish a designed voice so it is usable in TTS
 * Endpoint: POST /voices/v1/voices/{voiceId}:publish
 */
export async function publishInworldVoice(
  apiKey: string,
  voiceId: string,
  options?: { displayName?: string; description?: string; tags?: string[] }
): Promise<InworldVoice> {
  const res = await inworldFetch(`/voices/v1/voices/${encodeURIComponent(voiceId)}:publish`, {
    method: "POST",
    body: JSON.stringify(options ?? {}),
  }, apiKey);

  if (!res.ok) throw await inworldError(res);
  const json = (await res.json()) as { voice?: RawInworldVoice };
  return mapInworldVoice((json.voice ?? json) as RawInworldVoice);
}

/**
 * Synthesize speech (REST - non-streaming)
 * Endpoint: POST /tts/v1/voice
 * Response is JSON with a base64 `audioContent` field.
 */
export async function synthesizeInworldTTS(
  apiKey: string,
  options: TTSRequest
): Promise<Blob> {
  const res = await inworldFetch("/tts/v1/voice", {
    method: "POST",
    body: JSON.stringify(buildTTSBody(options)),
  }, apiKey);

  if (!res.ok) throw await inworldError(res);

  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const json = (await res.json()) as { audioContent?: string };
    if (typeof json.audioContent === "string" && json.audioContent.length > 0) {
      const bytes = Buffer.from(json.audioContent, "base64");
      return new Blob([new Uint8Array(bytes)], { type: getAudioMimeType(options.outputFormat ?? "mp3") });
    }
  }
  return res.blob();
}

/**
 * Stream TTS audio (HTTP streaming)
 * Endpoint: POST /tts/v1/voice:stream
 * Streaming responses are newline-delimited JSON with base64 `audioContent` fields.
 */
export async function streamInworldTTS(
  apiKey: string,
  options: TTSRequest,
  onChunk: (chunk: Uint8Array) => void
): Promise<void> {
  const res = await inworldFetch("/tts/v1/voice:stream", {
    method: "POST",
    body: JSON.stringify(buildTTSBody(options)),
  }, apiKey);

  if (!res.ok) throw await inworldError(res);

  const reader = res.body?.getReader();
  if (!reader) throw new InworldApiError("No response body", 500);

  const contentType = res.headers.get("content-type") ?? "";
  const streamingJson = contentType.includes("application/json");

  try {
    if (!streamingJson) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) onChunk(value);
        return;
      }
    }

    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      buffer += decoder.decode(value, { stream: true });
      let newlineIndex: number;
      while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, newlineIndex).trim();
        buffer = buffer.slice(newlineIndex + 1);
        if (!line) continue;
        try {
          const evt = JSON.parse(line) as { audioContent?: string };
          if (typeof evt.audioContent === "string" && evt.audioContent.length > 0) {
            onChunk(new Uint8Array(Buffer.from(evt.audioContent, "base64")));
          }
        } catch {
          // Skip malformed/keepalive lines
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Create a Realtime API session.
 * Inworld realtime accepts `wss://api.inworld.ai/api/v1/realtime/session?key=<sessionId>&protocol=realtime`.
 * Browser WebSockets need shareable bearer credentials, so a fresh session id is minted server-side
 * and the client authenticates with the API key as a Basic token.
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
  void apiKey;
  void config;
  const sessionId = crypto.randomUUID();
  return {
    sessionUrl: `wss://api.inworld.ai/api/v1/realtime/session?key=${encodeURIComponent(sessionId)}&protocol=realtime`,
    sessionId,
  };
}

/**
 * Fetch STUN/TURN servers for the Inworld WebRTC transport.
 * Endpoint: GET /v1/realtime/ice-servers
 */
export async function fetchInworldIceServers(apiKey: string): Promise<RTCIceServer[]> {
  const res = await inworldBearerFetch("/v1/realtime/ice-servers", { method: "GET" }, apiKey);
  if (!res.ok) throw await inworldError(res);
  const json = (await res.json()) as { ice_servers?: RTCIceServer[] };
  return json.ice_servers ?? [];
}

/**
 * Exchange SDP with the Inworld WebRTC proxy.
 * Endpoint: POST /v1/realtime/calls (raw SDP offer, application/sdp).
 * The proxy returns the raw SDP answer as the response body.
 */
export async function createInworldRealtimeCall(apiKey: string, sdp: string): Promise<{ sdp: string }> {
  // SDP media descriptions are CRLF-terminated; a missing trailing line break
  // can make Inworld's parser reject an otherwise-valid offer.
  const body = sdp.endsWith("\r\n") ? sdp : `${sdp}\r\n`;

  const res = await inworldBearerFetch("/v1/realtime/calls", {
    method: "POST",
    headers: { "Content-Type": "application/sdp" },
    body,
  }, apiKey);

  if (!res.ok) throw await inworldError(res);

  return { sdp: await res.text() };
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