import type { ProviderResponse, DownloaderResult } from "../downloader-types";

/**
 * YouTube Downloader API (Cloud API Hub)
 * Host: yt-dl-alternative.p.rapidapi.com
 * Endpoint: GET /v2
 * Params: id (YouTube video ID)
 * Returns: links[] with mp4 quality URLs, audio URL, title, thumbnail
 */
export async function fetchYoutube(url: string): Promise<ProviderResponse> {
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) {
    return { ok: false, error: "API key not configured. Set RAPIDAPI_KEY in environment.", errorType: "config_error" };
  }

  try {
    // Extract YouTube video ID from URL
    const videoId = extractYoutubeId(url);
    if (!videoId) {
      return { ok: false, error: "Could not extract YouTube video ID from URL.", errorType: "invalid_url" };
    }

    const apiUrl = `https://yt-dl-alternative.p.rapidapi.com/v2?id=${encodeURIComponent(videoId)}`;

    const res = await fetch(apiUrl, {
      method: "GET",
      headers: {
        "x-rapidapi-key": apiKey,
        "x-rapidapi-host": "yt-dl-alternative.p.rapidapi.com",
      },
      signal: AbortSignal.timeout(20000),
    });

    if (res.status === 429) {
      return { ok: false, error: "YouTube API rate limit reached. Please try again later.", errorType: "rate_limit" };
    }
    if (res.status === 404) {
      return { ok: false, error: "YouTube video not found or is private.", errorType: "not_found" };
    }
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return {
        ok: false,
        error: body.error || body.message || `YouTube API error (${res.status})`,
        errorType: `http_${res.status}`,
      };
    }

    const data = await res.json();
    const formats: DownloaderResult["formats"] = [];

    // Extract MP4 download links with quality
    if (data.links && Array.isArray(data.links)) {
      for (const link of data.links) {
        if (link.mp4 && link.mp4.url) {
          formats.push({
            formatId: link.url || link.id || `mp4-${link.quality || link.height}`,
            quality: link.quality || (link.height ? `${link.height}p` : "auto"),
            mimeType: "video/mp4",
            downloadUrl: link.mp4.url,
            fileSize: link.mp4.size,
          });
        }
      }
    }

    // Audio-only (MP3)
    if (data.audio && data.audio.url) {
      formats.push({
        formatId: "audio-mp3",
        quality: "audio",
        mimeType: "audio/mpeg",
        downloadUrl: data.audio.url,
        fileSize: data.audio.size,
      });
    }

    // Extract thumbnail
    const thumbnail = data.thumbnail?.url || data.thumbnail;

    return {
      ok: true,
      data: {
        platform: "youtube",
        title: data.title || data.name,
        thumbnail,
        duration: data.duration,
        formats,
      },
    };
  } catch (err: any) {
    if (err.name === "TimeoutError") {
      return { ok: false, error: "YouTube API request timed out.", errorType: "timeout" };
    }
    return { ok: false, error: "Failed to reach YouTube API.", errorType: "network_error" };
  }
}

function extractYoutubeId(url: string): string | null {
  try {
    const urlObj = new URL(url);
    // youtu.be/<id>
    if (urlObj.hostname === "youtu.be") {
      return urlObj.pathname.slice(1).split("?")[0] || null;
    }
    // youtube.com/watch?v=<id>
    if (urlObj.hostname.includes("youtube.com")) {
      const v = urlObj.searchParams.get("v");
      if (v) return v;
      // /shorts/<id>
      const shorts = urlObj.pathname.match(/\/shorts\/([A-Za-z0-9_-]{11})/);
      if (shorts) return shorts[1];
      // /embed/<id>
      const embed = urlObj.pathname.match(/\/embed\/([A-Za-z0-9_-]{11})/);
      if (embed) return embed[1];
    }
    return null;
  } catch {
    return null;
  }
}
