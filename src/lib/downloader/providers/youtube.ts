import type { ProviderResponse, DownloaderResult } from "../downloader-types";

/**
 * YouTube Downloader API (Cloud API Hub)
 * Host: yt-dl-alternative.p.rapidapi.com
 * Endpoint: GET /download
 * Params: id (YouTube video ID), filter, quality
 * Returns: Array of format objects with mimeType, qualityLabel, url, width, height, contentLength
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

    const apiUrl = `https://yt-dl-alternative.p.rapidapi.com/download?id=${encodeURIComponent(videoId)}&filter=audioandvideo`;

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

    // The /download endpoint returns an array of format objects
    if (!Array.isArray(data)) {
      return { ok: false, error: "Unexpected response from YouTube API.", errorType: "invalid_response" };
    }

    const formats: DownloaderResult["formats"] = [];

    for (const fmt of data) {
      if (fmt.url) {
        // Determine quality label
        const quality = fmt.qualityLabel || (fmt.height ? `${fmt.height}p` : "auto");
        const isVideo = fmt.hasVideo || fmt.mimeType?.includes("video");
        const isAudio = fmt.hasAudio || fmt.mimeType?.includes("audio");

        // Skip video-only formats (muted) — only show formats with both video and audio
        if (isVideo && !isAudio) continue;

        formats.push({
          formatId: `itag-${fmt.itag}`,
          quality,
          mimeType: fmt.mimeType || (isAudio ? "audio/webm" : "video/mp4"),
          downloadUrl: fmt.url,
          fileSize: fmt.contentLength ? parseInt(fmt.contentLength) : undefined,
        });
      }
    }

    // If no formats with both video+audio, also try audio-only
    if (formats.length === 0) {
      const audioUrl = `https://yt-dl-alternative.p.rapidapi.com/download?id=${encodeURIComponent(videoId)}&filter=audioonly`;
      const audioRes = await fetch(audioUrl, {
        method: "GET",
        headers: {
          "x-rapidapi-key": apiKey,
          "x-rapidapi-host": "yt-dl-alternative.p.rapidapi.com",
        },
        signal: AbortSignal.timeout(15000),
      });
      if (audioRes.ok) {
        const audioData = await audioRes.json();
        if (Array.isArray(audioData)) {
          for (const fmt of audioData) {
            if (fmt.url) {
              formats.push({
                formatId: `audio-${fmt.itag}`,
                quality: "audio",
                mimeType: fmt.mimeType || "audio/webm",
                downloadUrl: fmt.url,
                fileSize: fmt.contentLength ? parseInt(fmt.contentLength) : undefined,
              });
            }
          }
        }
      }
    }

    // Get video info for title and thumbnail
    let title: string | undefined;
    let thumbnail: string | undefined;
    try {
      const infoUrl = `https://yt-dl-alternative.p.rapidapi.com/info?id=${encodeURIComponent(videoId)}`;
      const infoRes = await fetch(infoUrl, {
        method: "GET",
        headers: {
          "x-rapidapi-key": apiKey,
          "x-rapidapi-host": "yt-dl-alternative.p.rapidapi.com",
        },
        signal: AbortSignal.timeout(10000),
      });
      if (infoRes.ok) {
        const info = await infoRes.json();
        title = info.title;
        // Extract thumbnail from thumbnail array or thumbnails object
        if (Array.isArray(info.thumbnail) && info.thumbnail.length > 0) {
          thumbnail = info.thumbnail[info.thumbnail.length - 1]?.url;
        } else if (info.thumbnails && typeof info.thumbnails === "object") {
          const thumbValues = Object.values(info.thumbnails) as any[];
          if (thumbValues.length > 0) {
            thumbnail = thumbValues[thumbValues.length - 1]?.url;
          }
        }
      }
    } catch {
      // Info fetch failed — continue without title/thumbnail
    }

    if (formats.length === 0) {
      return { ok: false, error: "No downloadable formats found for this video.", errorType: "no_formats" };
    }

    return {
      ok: true,
      data: {
        platform: "youtube",
        title,
        thumbnail,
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
