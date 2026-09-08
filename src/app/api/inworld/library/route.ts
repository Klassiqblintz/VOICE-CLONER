import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listInworldVoices, getInworldVoice, InworldApiError, resolveInworldApiKey } from "@/lib/inworld";

export const runtime = "nodejs";

export async function GET(req: Request) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const { searchParams } = new URL(req.url);
  const language = searchParams.get("language")?.trim();
  const gender = searchParams.get("gender")?.trim();
  const type = searchParams.get("type") as "instant" | "professional" | "designed" | undefined;
  const page = parseInt(searchParams.get("page") || "1", 10);
  const pageSize = Math.min(parseInt(searchParams.get("pageSize") || "24", 10), 100);

  try {
    const result = await listInworldVoices(resolveInworldApiKey(resolveInworldApiKey(user.inworldApiKey || undefined)), {
      language,
      gender,
      type,
      page,
      pageSize,
      isOwner: false, // Library shows public voices
    });

    // Get user's saved voices to mark "Add to my voices" button state
    const myVoices = await prisma.voice.findMany({
      where: { userId: user.id, source: "inworld" },
      select: { inworldVoiceId: true },
    });
    const myVoiceIds = new Set(myVoices.map(v => v.inworldVoiceId).filter(Boolean));

    return NextResponse.json({
      voices: result.voices.map(v => ({
        id: v.id,
        name: v.name,
        description: v.description,
        language: v.language,
        accent: v.accent,
        gender: v.gender,
        useCase: v.useCase,
        age: v.age,
        previewUrl: v.previewUrl,
        isCloned: v.isCloned,
        type: v.type,
        isOwned: myVoiceIds.has(v.id),
        previewFileUrl: v.preview_file_url,
        locales: v.locales,
        country: v.country,
        isPro: v.is_pro,
      })),
      hasMore: result.hasMore,
      nextPageToken: result.nextPageToken,
    });
  } catch (err) {
    if (err instanceof InworldApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status >= 400 && err.status < 500 ? err.status : 502 });
    }
    console.error("[inworld/library] Unexpected error:", err);
    return NextResponse.json({ error: "Failed to load voice library" }, { status: 502 });
  }
}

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

  let body: { id?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON body" }, { status: 400 });
  }

  const voiceId = String(body.id ?? "").trim();
  if (!voiceId) {
    return NextResponse.json({ error: "Voice ID is required" }, { status: 400 });
  }

  try {
    // Check if already saved
    const existing = await prisma.voice.findFirst({
      where: { userId: user.id, inworldVoiceId: voiceId, source: "inworld" },
    });
    if (existing) {
      return NextResponse.json({
        id: existing.id,
        title: existing.title,
        message: "Voice already in your library",
      });
    }

    const inworldVoice = await getInworldVoice(resolveInworldApiKey(resolveInworldApiKey(user.inworldApiKey || undefined)), voiceId);

    const row = await prisma.voice.create({
      data: {
        userId: user.id,
        source: "inworld",
        fishModelId: null,
        inworldVoiceId: inworldVoice.id,
        inworldVoiceType: inworldVoice.isCloned ? "instant" : "designed",
        inworldModel: "inworld-tts-2",
        inworldDeliveryMode: "BALANCED",
        title: inworldVoice.name,
        description: inworldVoice.description,
        state: "ready",
        previewPath: inworldVoice.preview_file_url,
      },
    });

    return NextResponse.json(
      {
        id: row.id,
        inworldVoiceId: inworldVoice.id,
        title: row.title,
        message: "Voice added to your library",
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && err.message.includes("Inworld")) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    console.error("[inworld/library] POST error:", err);
    return NextResponse.json({ error: "Failed to add voice from library" }, { status: 502 });
  }
}