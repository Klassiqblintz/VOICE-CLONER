import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_API_KEY = process.env.GROQ_API_KEY;

const VALID_MODELS = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"];

export async function POST(req: Request) {
  let _user;
  try {
    _user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    throw e;
  }

  if (!GROQ_API_KEY) {
    return NextResponse.json({ error: "AI chat not configured" }, { status: 503 });
  }

  let body: { messages: { role: string; content: string }[]; model?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { messages, model } = body;
  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: "Messages required" }, { status: 400 });
  }

  const selectedModel = model && VALID_MODELS.includes(model) ? model : "llama-3.3-70b-versatile";

  try {
    const resp = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: selectedModel,
        messages,
        stream: false,
      }),
    });

    if (!resp.ok) {
      const err = await resp.text();
      console.error("Groq error:", resp.status, err);
      if (resp.status === 429) {
        return NextResponse.json({ error: "Rate limit reached, try again shortly" }, { status: 429 });
      }
      return NextResponse.json({ error: "AI service error" }, { status: 502 });
    }

    const data = await resp.json();
    const content = data.choices?.[0]?.message?.content ?? "";
    return NextResponse.json({ content, model: selectedModel });
  } catch (err) {
    console.error("Groq request failed:", err);
    return NextResponse.json({ error: "AI service unavailable" }, { status: 503 });
  }
}