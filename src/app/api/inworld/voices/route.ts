import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listInworldVoices, InworldApiError, resolveInworldApiKey } from "@/lib/inworld";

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
  const language = searchParams.get("language") || undefined;
  const gender = searchParams.get("gender") || undefined;
  const type = searchParams.get("type") as "instant" | "professional" | "designed" | undefined;
  const page = Math.max(parseInt(searchParams.get("page") || "1", 10), 1);
  const pageSize = Math.min(parseInt(searchParams.get("pageSize") || "20", 10), 100);
  const isOwner = searchParams.get("isOwner") === "true";

  // "My voices" are the source of truth: everything the user cloned, designed, or added
  // is stored in the database, so it is listed here even if the Inworld catalog list
  // does not surface the user's own workspace voices.
  if (isOwner) {
    const myVoices = await prisma.voice.findMany({
      where: {
        userId: user.id,
        source: "inworld",
        ...(type ? { inworldVoiceType: type } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    const total = myVoices.length;
    const start = (page - 1) * pageSize;
    const pageItems = myVoices.slice(start, start + pageSize);

    return NextResponse.json({
      voices: pageItems.map(v => ({
        id: v.id,
        name: v.title,
        description: v.description ?? undefined,
        type: (v.inworldVoiceType as InworldVoiceType) ?? "instant",
        model: v.inworldModel ?? "inworld-tts-2",
        isOwned: true,
        isCloned: v.inworldVoiceType !== "designed",
        inworldVoiceId: v.inworldVoiceId,
        previewUrl: v.previewPath ?? undefined,
        state: v.state,
        createdAt: v.createdAt,
        language: undefined,
      })),
      hasMore: start + pageSize < total,
      nextPageToken: undefined,
    });
  }

  try {
    let apiKey: string;
    try {
      apiKey = resolveInworldApiKey(user.inworldApiKey || undefined);
    } catch {
      return NextResponse.json({ error: "Inworld API key not configured" }, { status: 400 });
    }

    const result = await listInworldVoices(apiKey, {
      language,
      gender,
      type,
      page,
      pageSize: pageSize + 1, // Fetch one extra to check hasMore
      isOwner,
    });

    // Get user's saved voices to mark "isOwned"
    const myVoices = await prisma.voice.findMany({
      where: { userId: user.id, source: "inworld" },
      select: { inworldVoiceId: true },
    });
    const myVoiceIds = new Set(myVoices.map(v => v.inworldVoiceId).filter(Boolean));

    const voices = result.voices.slice(0, pageSize).map(v => ({
      ...v,
      isOwned: myVoiceIds.has(v.id),
    }));

    return NextResponse.json({
      voices,
      hasMore: result.voices.length > pageSize,
      nextPageToken: result.nextPageToken,
    });
  } catch (err) {
    if (err instanceof InworldApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status >= 400 && err.status < 500 ? err.status : 502 });
    }
    console.error("[inworld/voices] Unexpected error:", err);
    return NextResponse.json({ error: "Failed to load voices" }, { status: 502 });
  }
}

type InworldVoiceType = "instant" | "professional" | "designed";