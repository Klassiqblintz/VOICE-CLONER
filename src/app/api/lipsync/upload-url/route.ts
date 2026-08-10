import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { auth, AuthError } from "@/lib/auth";
import { createSampleUploadUrl } from "@/lib/storage";

export const runtime = "nodejs";

const ALLOWED = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska"];

export async function POST(req: Request) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const type = (req.headers.get("x-content-type") ?? "").toLowerCase();
  if (!ALLOWED.includes(type)) {
    return NextResponse.json(
      { error: "Unsupported video format. Use .mp4, .mov, .webm, or .mkv" },
      { status: 400 }
    );
  }

  const path = `lipsync/${user.id}/${randomUUID()}.mp4`;
  const signedUrl = await createSampleUploadUrl(path);
  return NextResponse.json({ path, uploadUrl: signedUrl });
}
