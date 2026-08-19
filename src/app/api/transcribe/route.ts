import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";

const GROQ_API_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const GROQ_API_KEY = process.env.GROQ_API_KEY;

const VALID_MODELS = ["whisper-large-v3", "whisper-large-v3-turbo"];

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

export async function POST(req: Request) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    throw e;
  }

  if (!GROQ_API_KEY) {
    return NextResponse.json({ error: "Transcription not configured" }, { status: 503 });
  }

  const form = await req.formData();
  const audioFile = form.get("audio");
  const model = form.get("model");

  if (!audioFile || !(audioFile instanceof File)) {
    return NextResponse.json({ error: "Audio file required" }, { status: 400 });
  }

  if (audioFile.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "File too large (max 25MB)" }, { status: 413 });
  }

  const selectedModel = VALID_MODELS.includes(String(model || "")) ? String(model) : "whisper-large-v3";

  try {
    const groqForm = new FormData();
    groqForm.append("file", audioFile);
    groqForm.append("model", selectedModel);
    groqForm.append("response_format", "verbose_json");

    const resp = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: groqForm,
    });

    if (!resp.ok) {
      const err = await resp.text();
      console.error("Groq transcription error:", resp.status, err);
      if (resp.status === 429) {
        return NextResponse.json({ error: "Rate limit reached, try again shortly" }, { status: 429 });
      }
      if (resp.status === 413) {
        return NextResponse.json({ error: "File too large for transcription service" }, { status: 413 });
      }
      return NextResponse.json({ error: "Transcription service error" }, { status: 502 });
    }

    const data = await resp.json();

    const segments = (data.segments ?? []).map((seg: { id: number; start: number; end: number; text: string }) => ({
      id: seg.id,
      start: seg.start,
      end: seg.end,
      text: seg.text,
    }));

    return NextResponse.json({
      text: data.text ?? "",
      segments,
      model: selectedModel,
    });
  } catch (err) {
    console.error("Groq transcription request failed:", err);
    return NextResponse.json({ error: "Transcription service unavailable" }, { status: 503 });
  }
}