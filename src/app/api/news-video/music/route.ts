import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { searchInternetArchiveMusic } from "@/lib/news-video/assets";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    throw e;
  }

  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q") || "";

  if (!query.trim()) return NextResponse.json({ tracks: [] });

  const tracks = await searchInternetArchiveMusic(query.trim());
  return NextResponse.json({ tracks });
}