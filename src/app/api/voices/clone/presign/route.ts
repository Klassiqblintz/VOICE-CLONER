import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { auth, AuthError } from "@/lib/auth";
import { createSampleUploadUrl } from "@/lib/storage";

export const runtime = "nodejs";

const ALLOWED_EXTENSIONS = new Set(["mp3", "wav", "m4a", "mp4", "ogg", "webm", "aac", "flac", "opus"]);
const MAX_SIZE = 100 * 1024 * 1024;

export async function POST(req: Request) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  let body: { extension?: unknown; size?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON body" }, { status: 400 });
  }

  const extension = String(body.extension ?? "").toLowerCase().replace(/^\./, "");
  const size = Number(body.size ?? 0);

  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return NextResponse.json(
      { error: "Unsupported format. Use .mp3, .wav, .m4a or .mp4" },
      { status: 400 }
    );
  }
  if (!Number.isFinite(size) || size <= 0) {
    return NextResponse.json({ error: "Invalid file size" }, { status: 400 });
  }
  if (size > MAX_SIZE) {
    return NextResponse.json({ error: "Audio file is too large (max 100MB)" }, { status: 400 });
  }

  const samplePath = `${user.id}/${randomUUID()}.${extension}`;

  try {
    const uploadUrl = await createSampleUploadUrl(samplePath);
    return NextResponse.json({ samplePath, uploadUrl });
  } catch {
    return NextResponse.json(
      { error: "Could not prepare upload. Please try again." },
      { status: 502 }
    );
  }
}
