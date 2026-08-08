import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateSpeech, resolveFishApiKey, FishAuthError } from "@/lib/fish";

export const runtime = "nodejs";

const generateSchema = z.object({
  text: z.string().min(1, "Text is required").max(5000),
  reference_id: z.string().min(1).optional(),
  speed: z.number().min(0.5).max(2).optional(),
  volume: z.number().min(-20).max(20).optional(),
  normalize_loudness: z.boolean().optional(),
  normalize: z.boolean().optional(),
  model: z.enum(["s2.1-pro", "s2.1-pro-free"]).default("s2.1-pro"),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  let apiKey: string;
  try {
    apiKey = resolveFishApiKey(user.fishApiKey);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Fish API key missing";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const upstream = await generateSpeech({
      apiKey,
      text: parsed.data.text,
      referenceId: parsed.data.reference_id,
      speed: parsed.data.speed,
      volume: parsed.data.volume,
      normalizeLoudness: parsed.data.normalize_loudness,
      normalize: parsed.data.normalize,
      model: parsed.data.model,
      format: "mp3",
      latency: "normal",
    });

    if (!upstream.ok) {
      const text = await upstream.text();
      let message = `Fish Audio TTS failed (${upstream.status})`;
      try {
        const json = JSON.parse(text);
        if (json.message) message = json.message;
      } catch {
        if (text) message = text.slice(0, 300);
      }
      if (upstream.status === 401 || upstream.status === 403) {
        return NextResponse.json({ error: message }, { status: 401 });
      }
      return NextResponse.json({ error: message }, { status: upstream.status });
    }

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Disposition": 'inline; filename="generated.mp3"',
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof FishAuthError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    const message = err instanceof Error ? err.message : "Speech generation failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}