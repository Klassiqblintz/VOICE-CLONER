import type { AssetSearchResult, MusicTrack } from "@/lib/news-video/types";

const PEXELS_API_KEY = process.env.PEXELS_API_KEY;

interface PexelsVideoFile {
  link?: string;
  width?: number;
  height?: number;
}

interface PexelsVideo {
  video_files?: PexelsVideoFile[];
  video_pictures?: Array<{ picture?: string }>;
  user?: { name?: string };
}

interface PexelsPhoto {
  src?: { large?: string; original?: string; medium?: string; small?: string };
  photographer?: string;
  width?: number;
  height?: number;
}

interface OpenverseResult {
  url?: string;
  thumbnail?: string;
  creator?: string;
  width?: number;
  height?: number;
}

interface ArchiveDoc {
  identifier?: string;
  title?: string;
  creator?: string | string[];
}

export async function searchPexels(query: string, orientation = "portrait"): Promise<AssetSearchResult[]> {
  if (!PEXELS_API_KEY) return [];
  try {
    const resp = await fetch(
      `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&orientation=${orientation}&per_page=12`,
      { headers: { Authorization: PEXELS_API_KEY }, signal: AbortSignal.timeout(12000) }
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as { videos?: PexelsVideo[] };
    return (data.videos || [])
      .map((v): AssetSearchResult => {
        const files = v.video_files || [];
        const landscape = files.find((f) => f.width && f.height && f.width >= f.height) || files[0];
        const preview = (v.video_pictures || []).find((p) => p.picture)?.picture;
        return {
          kind: "video",
          url: landscape?.link || "",
          previewUrl: preview,
          attribution: `Pexels • ${v.user?.name || "Pexels"}`,
          width: landscape?.width,
          height: landscape?.height,
        };
      })
      .filter((r) => r.url);
  } catch (e) {
    console.error("Pexels search error:", e);
    return [];
  }
}

export async function searchPexelsImages(query: string, orientation = "portrait"): Promise<AssetSearchResult[]> {
  if (!PEXELS_API_KEY) return [];
  try {
    const resp = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&orientation=${orientation}&per_page=15`,
      { headers: { Authorization: PEXELS_API_KEY }, signal: AbortSignal.timeout(12000) }
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as { photos?: PexelsPhoto[] };
    return (data.photos || [])
      .map((p): AssetSearchResult => ({
        kind: "image",
        url: p.src?.large || p.src?.original || "",
        previewUrl: p.src?.medium || p.src?.small || "",
        attribution: `Pexels • ${p.photographer || "Pexels"}`,
        width: p.width,
        height: p.height,
      }))
      .filter((r) => r.url);
  } catch (e) {
    console.error("Pexels image search error:", e);
    return [];
  }
}

export async function searchOpenverse(query: string, orientation = "portrait"): Promise<AssetSearchResult[]> {
  try {
    const orientationQuery = orientation === "portrait" ? "&aspect_ratio=tall" : "";
    const resp = await fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=15${orientationQuery}`,
      { headers: { "User-Agent": "klassiq-klones/1.0" }, signal: AbortSignal.timeout(12000) }
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as { results?: OpenverseResult[] };
    return (data.results || [])
      .map((r): AssetSearchResult => ({
        kind: "image",
        url: r.url || "",
        previewUrl: r.thumbnail || r.url || "",
        attribution: r.creator ? `CC • ${r.creator}` : "Openverse (CC)",
        width: r.width,
        height: r.height,
      }))
      .filter((r) => r.url);
  } catch (e) {
    console.error("Openverse search error:", e);
    return [];
  }
}

export async function searchAssets(query: string, orientation = "portrait"): Promise<AssetSearchResult[]> {
  const [pexelsVideos, pexelsImages, openverse] = await Promise.all([
    searchPexels(query, orientation),
    searchPexelsImages(query, orientation),
    searchOpenverse(query, orientation),
  ]);
  return [...pexelsVideos, ...pexelsImages, ...openverse];
}

export async function searchInternetArchiveMusic(query: string): Promise<MusicTrack[]> {
  try {
    const resp = await fetch(
      `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
        `mediatype:audio AND (${query} OR "royalty free")`
      )}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=downloads&rows=15&page=1&output=json&sort[]=downloads+desc`,
      { signal: AbortSignal.timeout(12000) }
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as { response?: { docs?: ArchiveDoc[] } };
    const docs = data?.response?.docs || [];
    return docs.map((d) => ({
      id: String(d.identifier),
      title: String(d.title || d.identifier),
      creator: d.creator ? String(Array.isArray(d.creator) ? d.creator[0] : d.creator) : undefined,
      url: `https://archive.org/download/${d.identifier}/${d.identifier}.mp3`,
    }));
  } catch (e) {
    console.error("IA music search error:", e);
    return [];
  }
}