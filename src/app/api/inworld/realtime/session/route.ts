import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { createRealtimeSession, InworldApiError, resolveInworldApiKey } from "@/lib/inworld";
import { z } from "zod";

export const runtime = "nodejs";

const sessionSchema = z.object({
  model: z.string().min(1),
  voice: z.string().min(1),
  ttsModel: z.enum(["inworld-tts-2", "inworld-tts-1.5-max", "inworld-tts-1.5-mini"]),
  deliveryMode: z.enum(["STABLE", "BALANCED", "EXPRESSIVE"]).optional(),
  language: z.string().optional(),
  tools: z.array(z.object({
    name: z.string(),
    description: z.string(),
    parameters: z.record(z.string(), z.unknown()),
  })).optional(),
  turnDetection: z.object({
    type: z.literal("semantic_vad"),
    eagerness: z.enum(["low", "medium", "high"]).optional(),
  }).optional(),
  instructions: z.string().optional(),
});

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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON body" }, { status: 400 });
  }

  const parsed = sessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid session config" }, { status: 400 });
  }

  try {
    const apiKey = resolveInworldApiKey(user.inworldApiKey || undefined);
    const result = await createRealtimeSession(apiKey, {
      model: parsed.data.model,
      voice: parsed.data.voice,
      ttsModel: parsed.data.ttsModel,
      deliveryMode: parsed.data.deliveryMode,
      language: parsed.data.language,
      tools: parsed.data.tools,
      turnDetection: parsed.data.turnDetection
        ? { type: "semantic_vad", eagerness: parsed.data.turnDetection.eagerness ?? "medium" }
        : undefined,
      instructions: parsed.data.instructions,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof InworldApiError) {
      console.error("[inworld/realtime/session] Inworld API error:", err.message, "status:", err.status);
      const status = err.status >= 400 && err.status < 500 ? err.status : 502;
      return NextResponse.json({ error: err.message, errorCode: err.errorCode }, { status });
    }
    console.error("[inworld/realtime/session] Unexpected error:", err);
    return NextResponse.json({ error: "Failed to create realtime session" }, { status: 502 });
  }
}