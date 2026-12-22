import { NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateSpeech, resolveFishApiKey, FishAuthError, FishApiError } from "@/lib/fish";
import { uploadGenerationFile } from "@/lib/storage";

export const runtime = "nodejs";

const MAX_VARIANTS = 2;

const generateSchema = z.object({
  text: z.string().min(1, "Text is required").max(5000),
  reference_id: z.string().min(1).optional(),
  speed: z.number().min(0.5).max(2).optional(),
  volume: z.number().min(-20).max(20).optional(),
  normalize_loudness: z.boolean().optional(),
  normalize: z.boolean().optional(),
  model: z.enum(["s2.1-pro", "s2.1-pro-free"]).default("s2.1-pro-free"),
  variants: z.number().int().min(1).max(MAX_VARIANTS).default(MAX_VARIANTS),
  temperature: z.number().min(0.5).max(1).optional(),
  mp3_bitrate: z.number().int().min(64).max(192).optional(),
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
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = generateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 }
    );
  }

  if (!parsed.data.reference_id) {
    return NextResponse.json({ error: "Select a cloned voice first" }, { status: 400 });
  }

  const voice = await prisma.voice.findFirst({
    where: {
      userId: user.id,
      OR: [{ id: parsed.data.reference_id }, { fishModelId: parsed.data.reference_id }],
    },
  });
  if (!voice) {
    return NextResponse.json({ error: "Voice not found" }, { status: 404 });
  }

  let apiKey: string;
  try {
    apiKey = resolveFishApiKey(user.fishApiKey);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Fish API key missing";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const calls = Array.from({ length: parsed.data.variants }, () =>
    generateSpeech({
      apiKey,
      text: parsed.data.text,
      referenceId: voice.fishModelId ?? undefined,
      speed: parsed.data.speed,
      volume: parsed.data.volume,
      normalizeLoudness: parsed.data.normalize_loudness,
      normalize: parsed.data.normalize,
      model: parsed.data.model,
      format: "mp3",
      latency: "normal",
      temperature: parsed.data.temperature,
      mp3Bitrate: parsed.data.mp3_bitrate ?? 192,
    })
  );

  const results = await Promise.allSettled(calls);
  const okResponses = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  const firstError = results.find((r) => r.status === "rejected") as
    | PromiseRejectedResult
    | undefined;

  if (okResponses.length === 0) {
    const err = firstError?.reason;
    if (err instanceof FishAuthError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof FishApiError) {
      const status = err.status >= 400 && err.status < 500 ? err.status : 502;
      return NextResponse.json({ error: err.message }, { status });
    }
    const message = err instanceof Error ? err.message : "Speech generation failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }

  const generationId = randomUUID();
  const basePath = `generations/${user.id}/${generationId}`;
  const variantPaths: string[] = [];
  const failures: string[] = [];

  for (const res of okResponses) {
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      let message = `Fish Audio TTS failed (${res.status})`;
      try {
        const json = JSON.parse(text);
        if (json.message) message = json.message;
      } catch {
        if (text) message = text.slice(0, 300);
      }
      failures.push(message);
      continue;
    }
    const index = variantPaths.length;
    const path = `${basePath}/${index}.mp3`;
    try {
      await uploadGenerationFile(path, await res.blob());
      variantPaths.push(path);
    } catch {
      failures.push("Could not save generated audio");
    }
  }

  if (variantPaths.length === 0) {
    return NextResponse.json(
      { error: failures[0] ?? "Speech generation failed" },
      { status: 502 }
    );
  }

  const generation = await prisma.generation.create({
    data: {
      userId: user.id,
      voiceId: voice.id,
      text: parsed.data.text,
      tagMode: parsed.data.text.includes("["),
      model: parsed.data.model,
      speed: parsed.data.speed ?? 1,
      volume: parsed.data.volume ?? 0,
      normalizeLoudness: parsed.data.normalize_loudness ?? true,
      normalize: parsed.data.normalize ?? true,
      variantPaths,
    },
  });

  return NextResponse.json(
    {
      generationId: generation.id,
      variants: variantPaths.map((path, index) => ({
        index,
        audioUrl: `/api/generations/${generation.id}/audio?variant=${index}`,
      })),
      partial: failures.length > 0,
      warnings: failures,
    },
    { status: 201 }
  );
}
