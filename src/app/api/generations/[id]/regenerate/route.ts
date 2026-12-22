import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateSpeech, resolveFishApiKey, FishAuthError, FishApiError } from "@/lib/fish";
import { uploadGenerationFile } from "@/lib/storage";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

export async function POST(_req: Request, { params }: { params: Params }) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const { id } = await params;
  const generation = await prisma.generation.findFirst({
    where: { id, userId: user.id },
    include: { voice: { select: { fishModelId: true } } },
  });
  if (!generation) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let apiKey: string;
  try {
    apiKey = resolveFishApiKey(user.fishApiKey);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Fish API key missing";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const calls = Array.from({ length: 2 }, () =>
    generateSpeech({
      apiKey,
      text: generation.text,
      referenceId: generation.voice.fishModelId ?? undefined,
      speed: generation.speed,
      volume: generation.volume,
      normalizeLoudness: generation.normalizeLoudness,
      normalize: generation.normalize,
      model: generation.model === "s2.1-pro" ? "s2.1-pro" : "s2.1-pro-free",
      format: "mp3",
      latency: "normal",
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

  const stamp = Date.now();
  const newPaths: string[] = [];
  const failures: string[] = [];

  for (const res of okResponses) {
    if (!res.ok) {
      failures.push(`Fish Audio TTS failed (${res.status})`);
      continue;
    }
    const path = `generations/${user.id}/${generation.id}/reg-${stamp}-${newPaths.length}.mp3`;
    try {
      await uploadGenerationFile(path, await res.blob());
      newPaths.push(path);
    } catch {
      failures.push("Could not save generated audio");
    }
  }

  if (newPaths.length === 0) {
    return NextResponse.json(
      { error: failures[0] ?? "Speech generation failed" },
      { status: 502 }
    );
  }

  const updated = await prisma.generation.update({
    where: { id: generation.id },
    data: { variantPaths: [...generation.variantPaths, ...newPaths] },
    select: { id: true, variantPaths: true },
  });

  return NextResponse.json({
    id: updated.id,
    variantCount: updated.variantPaths.length,
    added: newPaths.length,
    partial: failures.length > 0,
    warnings: failures,
  });
}