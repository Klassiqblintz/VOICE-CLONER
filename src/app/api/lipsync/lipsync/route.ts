import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import {
  DreamfaceAuthError,
  DreamfaceApiError,
  submitLipsync,
  submitLipsync2,
  uploadBufferToDreamface,
} from "@/lib/dreamface";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_FILE_BYTES = 100 * 1024 * 1024;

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
  label: string
): Promise<string> {
  if (file && file.size > 0) {
    if (file.size > MAX_FILE_BYTES) {
      throw new Error(`${label} too large (max ${MAX_FILE_BYTES / 1024 / 1024} MB)`);
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const mime = file.type || "application/octet-stream";
    const name = file.name || `${label}-${Date.now()}`;
    return uploadBufferToDreamface(buf, name, mime);
  }
  if (urlField && isHttpUrl(urlField.trim())) return urlField.trim();
  throw new Error(`Provide ${label} as a file upload or a public https URL`);
}

export async function POST(req: Request) {
  try {
    await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart FormData" }, { status: 400 });
  }

  const videoFile = form.get("video") as File | null;
  const audioFile = form.get("audio") as File | null;
  const videoUrlField = (form.get("videoUrl") as string | null)?.trim() || null;
  const audioUrlField = (form.get("audioUrl") as string | null)?.trim() || null;
  const vocalAudioFile = form.get("vocalAudio") as File | null;
  const vocalAudioUrlField = (form.get("vocalAudioUrl") as string | null)?.trim() || null;
  const fpsRaw = (form.get("fps") as string | null)?.trim() || "";
  const enhanceRaw = (form.get("videoEnhance") as string | null)?.trim() || "";
  const versionRaw = (form.get("version") as string | null)?.trim() || "1";

  const fps = fpsRaw ? Number(fpsRaw) : undefined;
  if (fps !== undefined && (!Number.isFinite(fps) || fps <= 0 || fps > 60)) {
    return NextResponse.json({ error: "fps must be a number between 1 and 60" }, { status: 400 });
  }
  const videoEnhanceFlag = enhanceRaw === "1" || enhanceRaw.toLowerCase() === "true";

  try {
    const [srcVideoUrl, audioUrl] = await Promise.all([
      resolveToUrl(videoFile, videoUrlField, "video"),
      resolveToUrl(audioFile, audioUrlField, "audio"),
    ]);

    let vocalAudioUrl: string | undefined;
    if (vocalAudioFile && vocalAudioFile.size > 0) {
      const buf = Buffer.from(await vocalAudioFile.arrayBuffer());
      vocalAudioUrl = await uploadBufferToDreamface(
        buf,
        vocalAudioFile.name || `vocal-${Date.now()}`,
        vocalAudioFile.type || "audio/mpeg"
      );
    } else if (vocalAudioUrlField && isHttpUrl(vocalAudioUrlField)) {
      vocalAudioUrl = vocalAudioUrlField;
    }

    const useV2 = versionRaw === "2" || versionRaw === "2.0" || Boolean(vocalAudioUrl) || fps !== undefined;

    const taskId = useV2
      ? await submitLipsync2({
          srcVideoUrl,
          audioUrl,
          vocalAudioUrl,
          fps,
          videoEnhance: videoEnhanceFlag ? 1 : 0,
        })
      : await submitLipsync({
          srcVideoUrl,
          audioUrl,
          videoEnhance: videoEnhanceFlag,
        });

    return NextResponse.json({ taskId }, { status: 201 });
  } catch (e) {
    if (e instanceof DreamfaceAuthError) {
      return NextResponse.json({ error: e.message }, { status: 503 });
    }
    if (e instanceof DreamfaceApiError) {
      const status = e.status && e.status >= 400 && e.status < 500 ? e.status : 502;
      return NextResponse.json({ error: e.message, code: e.code }, { status });
    }
    const message = e instanceof Error ? e.message : "Failed to create lip-sync task";
    const isClientErr = /too large|Provide |Unsupported/i.test(message);
    return NextResponse.json({ error: message }, { status: isClientErr ? 400 : 502 });
  }
}
