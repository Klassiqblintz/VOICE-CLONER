export const DREAMFACE_BASE_URL = "https://api.newportai.com";

const LIPSYNC_PATH = "/api/async/lipsync";
const LIPSYNC2_PATH = "/api/async/lipsync/2.0";
const DREAMAVATAR_PATH = "/api/async/dreamavatar/image_to_video/3.0fast";
const POLL_PATH = "/api/getAsyncResult";
const GET_POLICY_PATH = "/api/file/v1/get_policy";
const FINISH_UPLOAD_PATH = "/api/file/v1/policy_upload_finish";

export class DreamfaceAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DreamfaceAuthError";
  }
}

export class DreamfaceApiError extends Error {
  constructor(
    message: string,
    public readonly code: number,
    public readonly status?: number
  ) {
    super(message);
    this.name = "DreamfaceApiError";
  }
}

function getApiKey(): string {
  const key =
    process.env.DREAMFACE_API_KEY?.trim() ||
    process.env.DREAMAPI_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_DREAMFACE_API_KEY?.trim() ||
    "";
  if (!key) {
    throw new DreamfaceAuthError(
      "DreamFace API key not configured. Add DREAMFACE_API_KEY to your environment. Get one free at https://api.newportai.com (50 free credits, no card required)."
    );
  }
  return key;
}

function authHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getApiKey()}`,
  };
}

async function checkResponse(data: unknown): Promise<Record<string, unknown>> {
  const obj = data as Record<string, unknown>;
  const code = typeof obj.code === "number" ? obj.code : -1;
  if (code !== 0) {
    const message = typeof obj.message === "string" ? obj.message : "Unknown DreamFace error";
    throw new DreamfaceApiError(message, code);
  }
  const payload = obj.data as Record<string, unknown> | undefined;
  return payload ?? {};
}

export async function dreamfacePost(
  path: string,
  body: unknown
): Promise<Record<string, unknown>> {
  const url = `${DREAMFACE_BASE_URL}${path}`;
  const res = await fetch(url, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new DreamfaceApiError(
      `DreamFace request failed (${res.status}): ${text.slice(0, 500)}`,
      -1,
      res.status
    );
  }
  const json = (await res.json()) as unknown;
  return checkResponse(json);
}

export interface UploadPolicy {
  host: string;
  dir: string;
  accessId: string;
  policy: string;
  signature: string;
  callback: string;
  reqId: string;
}

async function getUploadPolicy(): Promise<UploadPolicy> {
  const data = await dreamfacePost(GET_POLICY_PATH, { scene: "Dream-CN" });
  const host = String(data.host ?? "");
  const dir = String(data.dir ?? "");
  const accessId = String(data.accessId ?? "");
  const policy = String(data.policy ?? "");
  const signature = String(data.signature ?? "");
  const callback = String(data.callback ?? "");
  const reqId = String(data.reqId ?? "");
  if (!host || !dir || !accessId || !policy || !signature) {
    throw new DreamfaceApiError("Failed to get upload policy from DreamFace", -1);
  }
  return { host, dir, accessId, policy, signature, callback, reqId };
}

export async function uploadBufferToDreamface(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<string> {
  const policy = await getUploadPolicy();
  const key = policy.dir + filename;

  const form = new FormData();
  form.append("key", key);
  form.append("policy", policy.policy);
  form.append("OSSAccessKeyId", policy.accessId);
  form.append("signature", policy.signature);
  form.append("callback", policy.callback);
  form.append("success_action_status", "200");
  form.append("file", new Blob([new Uint8Array(buffer)], { type: mimeType }), filename);

  const uploadRes = await fetch(policy.host, {
    method: "POST",
    body: form,
  });
  if (!uploadRes.ok) {
    const text = await uploadRes.text().catch(() => "");
    throw new DreamfaceApiError(
      `DreamFace OSS upload failed (${uploadRes.status}): ${text.slice(0, 500)}`,
      -1,
      uploadRes.status
    );
  }
  const uploadJson = (await uploadRes.json().catch(() => null)) as Record<string, unknown> | null;
  const uploadReqId =
    (uploadJson?.data as Record<string, unknown> | undefined)?.reqId ??
    (uploadJson?.reqId as string | undefined) ??
    policy.reqId;
  if (!uploadReqId || typeof uploadReqId !== "string") {
    throw new DreamfaceApiError("Upload succeeded but no reqId returned", -1);
  }

  const result = await dreamfacePost(FINISH_UPLOAD_PATH, { reqId: uploadReqId });
  const url = typeof result.url === "string" ? result.url : "";
  if (!url) throw new DreamfaceApiError("Upload verification failed: no URL returned", -1);
  return url;
}

export async function uploadFileToDreamface(file: File): Promise<string> {
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = file.type || "application/octet-stream";
  const name = file.name || `upload-${Date.now()}`;
  return uploadBufferToDreamface(buf, name, mime);
}

export async function submitDreamAvatar(params: {
  imageUrl: string;
  audioUrl: string;
  prompt: string;
  resolution?: "480p" | "720p";
}): Promise<string> {
  const body: Record<string, unknown> = {
    image: params.imageUrl,
    audio: params.audioUrl,
    prompt: params.prompt,
  };
  if (params.resolution) body.resolution = params.resolution;
  const data = await dreamfacePost(DREAMAVATAR_PATH, body);
  const taskId = typeof data.taskId === "string" ? data.taskId : "";
  if (!taskId) throw new DreamfaceApiError("No taskId returned from DreamAvatar", -1);
  return taskId;
}

export async function submitLipsync(params: {
  srcVideoUrl: string;
  audioUrl: string;
  videoWidth?: number;
  videoHeight?: number;
  videoEnhance?: boolean;
}): Promise<string> {
  const body: Record<string, unknown> = {
    srcVideoUrl: params.srcVideoUrl,
    audioUrl: params.audioUrl,
    videoParams: {
      video_width: params.videoWidth ?? 0,
      video_height: params.videoHeight ?? 0,
      video_enhance: params.videoEnhance ? 1 : 0,
    },
  };
  const data = await dreamfacePost(LIPSYNC_PATH, body);
  const taskId = typeof data.taskId === "string" ? data.taskId : "";
  if (!taskId) throw new DreamfaceApiError("No taskId returned from LipSync", -1);
  return taskId;
}

export async function submitLipsync2(params: {
  srcVideoUrl: string;
  audioUrl: string;
  vocalAudioUrl?: string;
  videoWidth?: number;
  videoHeight?: number;
  videoEnhance?: number;
  fps?: number;
}): Promise<string> {
  const body: Record<string, unknown> = {
    srcVideoUrl: params.srcVideoUrl,
    audioUrl: params.audioUrl,
    videoParams: {
      video_width: params.videoWidth ?? 0,
      video_height: params.videoHeight ?? 0,
      video_enhance: params.videoEnhance ?? 1,
    },
  };
  if (params.vocalAudioUrl) body.vocalAudioUrl = params.vocalAudioUrl;
  if (params.fps) body.fps = params.fps;
  const data = await dreamfacePost(LIPSYNC2_PATH, body);
  const taskId = typeof data.taskId === "string" ? data.taskId : "";
  if (!taskId) throw new DreamfaceApiError("No taskId returned from LipSync 2.0", -1);
  return taskId;
}

export type DreamfaceTaskStatus = "queued" | "processing" | "success" | "failed";

export interface PollResult {
  status: DreamfaceTaskStatus;
  rawStatus: number;
  taskId: string;
  reason?: string;
  outputUrl?: string;
  outputType?: "video" | "image" | "audio";
  videos?: string[];
  images?: string[];
  audios?: string[];
  raw: Record<string, unknown>;
}

export function extractPollOutput(
  data: Record<string, unknown>
): Omit<PollResult, "status" | "rawStatus" | "taskId" | "reason" | "raw"> {
  const videosRaw = Array.isArray(data.videos) ? (data.videos as Record<string, unknown>[]) : [];
  const imagesRaw = Array.isArray(data.images) ? (data.images as Record<string, unknown>[]) : [];
  const audiosRaw = Array.isArray(data.audios) ? (data.audios as Record<string, unknown>[]) : [];
  const videos = videosRaw.map((v) => String(v.videoUrl ?? "")).filter(Boolean);
  const images = imagesRaw.map((v) => String(v.imageUrl ?? "")).filter(Boolean);
  const audios = audiosRaw.map((v) => String(v.audioUrl ?? "")).filter(Boolean);
  let outputUrl: string | undefined;
  let outputType: "video" | "image" | "audio" | undefined;
  if (videos.length) {
    outputUrl = videos[0];
    outputType = "video";
  } else if (images.length) {
    outputUrl = images[0];
    outputType = "image";
  } else if (audios.length) {
    outputUrl = audios[0];
    outputType = "audio";
  }
  return { outputUrl, outputType, videos, images, audios };
}

export async function pollTask(taskId: string): Promise<PollResult> {
  const data = await dreamfacePost(POLL_PATH, { taskId });
  const task = (data.task as Record<string, unknown> | undefined) ?? {};
  const rawStatus = typeof task.status === "number" ? task.status : -1;
  const reason = typeof task.reason === "string" ? task.reason : undefined;
  const tid = typeof task.taskId === "string" ? task.taskId : taskId;
  let status: DreamfaceTaskStatus;
  if (rawStatus === 3) status = "success";
  else if (rawStatus === 4) status = "failed";
  else if (rawStatus === 0 || rawStatus === 1 || rawStatus === 2) status = "processing";
  else status = "queued";
  const extracted = extractPollOutput(data);
  return {
    status,
    rawStatus,
    taskId: tid,
    reason,
    raw: data,
    ...extracted,
  };
}

export function isDreamfaceConfigured(): boolean {
  return Boolean(
    process.env.DREAMFACE_API_KEY?.trim() ||
      process.env.DREAMAPI_API_KEY?.trim() ||
      process.env.NEXT_PUBLIC_DREAMFACE_API_KEY?.trim()
  );
}
