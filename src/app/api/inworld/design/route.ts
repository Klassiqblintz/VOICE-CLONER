import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { designInworldVoice, InworldApiError, resolveInworldApiKey } from "@/lib/inworld";
import { z } from "zod";

export const runtime = "nodejs";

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

  let body: { prompt?: unknown; stabilityMode?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON body" }, { status: 400 });
  }

  const prompt = String(body.prompt ?? "").trim();
  const stabilityMode = String(body.stabilityMode ?? "BALANCED") as "EXPRESSIVE" | "BALANCED" | "STABLE";

  const promptOk = z.string().min(10, "Prompt must be at least 10 characters").max(1000).safeParse(prompt).success;
  if (!promptOk) {
    return NextResponse.json({ error: "Prompt must be 10-1000 characters" }, { status: 400 });
  }

  try {
    const result = await designInworldVoice(resolveInworldApiKey(user.inworldApiKey || undefined), {
      prompt,
      stabilityMode: ["EXPRESSIVE", "BALANCED", "STABLE"].includes(stabilityMode) ? stabilityMode : "BALANCED",
    });

    // Create VoiceDesign record; candidates are persisted as objects so
    // preview text/audio survive polling and refreshes.
    const design = await prisma.voiceDesign.create({
      data: {
        userId: user.id,
        prompt,
        stabilityMode: "BALANCED",
        status: result.status,
        candidates: result.previews.map((p) => ({
          voiceId: p.voiceId,
          previewText: p.previewText ?? null,
          previewAudio: p.previewAudio ?? null,
        })),
      },
    });

    return NextResponse.json(
      {
        designId: design.id,
        jobId: design.id,
        candidates: result.previews,
        status: result.status,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof InworldApiError) {
      console.error("[inworld/design] Inworld API error:", err.message, "status:", err.status);
      const status = err.status >= 400 && err.status < 500 ? err.status : 502;
      return NextResponse.json({ error: err.message, errorCode: err.errorCode }, { status });
    }
    console.error("[inworld/design] Unexpected error:", err);
    return NextResponse.json({ error: "Voice design failed" }, { status: 502 });
  }
}