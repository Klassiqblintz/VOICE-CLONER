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
  const page = parseInt(searchParams.get("page") || "1", 10);
  const pageSize = Math.min(parseInt(searchParams.get("pageSize") || "20", 10), 100);
  const isOwner = searchParams.get("isOwner") === "true";

  try {
    let apiKey: string;
    try {
      apiKey = resolveInworldApiKey(user.inworldApiKey || undefined);
    } catch {
      return NextResponse.json({ error: "Inworld API key not configured" }, { status: 400 });
    }

    // First, get user's own Inworld voices from database
    const myVoices = await prisma.voice.findMany({
      where: { userId: user.id, source: "inworld" },
      select: { inworldVoiceId: true, title: true, inworldVoiceType: true, inworldModel: true },
    });
    const myVoiceIds = new Set(myVoices.map(v => v.inworldVoiceId).filter(Boolean));

    // Fetch from Inworld API
    const result = await listInworldVoices(apiKey, {
      language,
      gender,
      type,
      page,
      pageSize: pageSize + 1, // Fetch one extra to check hasMore
      isOwner,
    });

    // Filter and mark owned voices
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