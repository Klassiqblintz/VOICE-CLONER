import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  DreamfaceAuthError,
  DreamfaceApiError,
  submitDreamAvatar,
  uploadBufferToDreamface,
} from "@/lib/dreamface";

export const runtime = "nodejs";
export const maxDuration = 120;

const ALLOWED_IMAGE = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);
const ALLOWED_AUDIO = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/mp4",
  "audio/m4a",
  "audio/aac",
  "audio/flac",
  "audio/ogg",
  "audio/webm",
]);
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_PROMPT_LEN = 2000;

function isHttpUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

async function resolveToUrl(
  file: File | null,
  urlField: string | null,
  label: string,
  apiKey?: string | null
): Promise<string> {
  if (file && file.size > 0) {
    if (file.size > MAX_FILE_BYTES) {
      throw new Error(`${label} too large (max ${MAX_FILE_BYTES / 1024 / 1024} MB)`);
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const mime = file.type || "application/octet-stream";
    const name = file.name || `${label}-${Date.now()}`;
    return uploadBufferToDreamface(buf, name, mime, apiKey ?? null);
  }
  if (urlField && isHttpUrl(urlField.trim())) return urlField.trim();
  throw new Error(`Provide ${label} as a file upload or a public https URL`);
}

export async function POST(req: Request) {
  let authedUser;
  try {
    authedUser = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }
  const profile = await prisma.user.findUnique({ where: { id: authedUser.id }, select: { dreamfaceApiKey: true } });
  const dreamfaceKey = profile?.dreamfaceApiKey?.trim() || null;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart FormData" }, { status: 400 });
  }

  const imageFile = form.get("image") as File | null;
  const audioFile = form.get("audio") as File | null;
  const imageUrlField = (form.get("imageUrl") as string | null)?.trim() || null;
  const audioUrlField = (form.get("audioUrl") as string | null)?.trim() || null;
  const promptRaw = (form.get("prompt") as string | null)?.trim() || "";
  const resolutionRaw = (form.get("resolution") as string | null)?.trim() || "";

  if (!promptRaw) {
    return NextResponse.json({ error: "prompt is required (describe the avatar style)" }, { status: 400 });
  }
  if (promptRaw.length > MAX_PROMPT_LEN) {
    return NextResponse.json({ error: `prompt too long (max ${MAX_PROMPT_LEN})` }, { status: 400 });
  }
  let resolution: "480p" | "720p" | undefined;
  if (resolutionRaw) {
    if (resolutionRaw !== "480p" && resolutionRaw !== "720p") {
      return NextResponse.json({ error: "resolution must be 480p or 720p" }, { status: 400 });
    }
    resolution = resolutionRaw;
  }

  const imageMime = imageFile?.type ?? "";
  const audioMime = audioFile?.type ?? "";
  if (imageFile && imageFile.size > 0 && !ALLOWED_IMAGE.has(imageMime) && !imageMime.startsWith("image/")) {
    return NextResponse.json({ error: `Unsupported image type: ${imageMime || "unknown"}` }, { status: 400 });
  }
  if (audioFile && audioFile.size > 0 && !ALLOWED_AUDIO.has(audioMime) && !audioMime.startsWith("audio/")) {
    // still allow — DreamFace supports many — but warn via ok
  }

  try {
    const [imageUrl, audioUrl] = await Promise.all([
      resolveToUrl(imageFile, imageUrlField, "image", dreamfaceKey),
      resolveToUrl(audioFile, audioUrlField, "audio", dreamfaceKey),
    ]);

    const taskId = await submitDreamAvatar({ imageUrl, audioUrl, prompt: promptRaw, resolution, apiKey: dreamfaceKey });
    return NextResponse.json({ taskId }, { status: 201 });
  } catch (e) {
    if (e instanceof DreamfaceAuthError) {
      return NextResponse.json({ error: e.message }, { status: 503 });
    }
    if (e instanceof DreamfaceApiError) {
      const status = e.status && e.status >= 400 && e.status < 500 ? e.status : 502;
      return NextResponse.json({ error: e.message, code: e.code }, { status });
    }
    const message = e instanceof Error ? e.message : "Failed to create DreamAvatar task";
    const isClientErr = /too large|Provide |Unsupported|prompt/i.test(message);
    return NextResponse.json({ error: message }, { status: isClientErr ? 400 : 502 });
  }
}
