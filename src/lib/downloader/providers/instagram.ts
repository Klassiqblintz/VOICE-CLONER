import type { ProviderResponse, DownloaderResult } from "../downloader-types";

/**
 * Instagram Reels Downloader API (APIWren)
 * Host: instagram-reels-downloader.p.rapidapi.com
 * Endpoint: GET /reel
 * Params: url (Instagram post URL) or shortcode
 * Returns: video_url, thumbnail_url, caption, items[] (carousel), duration, etc.
 */
export async function fetchInstagram(url: string): Promise<ProviderResponse> {
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) {
    return { ok: false, error: "API key not configured. Set RAPIDAPI_KEY in environment.", errorType: "config_error" };
  }

  try {
    const params = new URLSearchParams({ url });
    const apiUrl = `https://instagram-reels-downloader.p.rapidapi.com/reel?${params.toString()}`;

    const res = await fetch(apiUrl, {
      method: "GET",
      headers: {
        "x-rapidapi-key": apiKey,
        "x-rapidapi-host": "instagram-reels-downloader.p.rapidapi.com",
      },
      signal: AbortSignal.timeout(15000),
    });

    if (res.status === 429) {
      return { ok: false, error: "Instagram API rate limit reached. Please try again later.", errorType: "rate_limit" };
    }
    if (res.status === 404) {
      return { ok: false, error: "Instagram post not found or is private.", errorType: "not_found" };
    }
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return {
        ok: false,
        error: body.error || body.message || `Instagram API error (${res.status})`,
        errorType: `http_${res.status}`,
      };
    }

    const data = await res.json();

    // Extract formats
    const formats: DownloaderResult["formats"] = [];

    // Main video (MP4 with audio)
    if (data.video_url) {
      formats.push({
        formatId: "video-mp4",
        quality: "720p",
        mimeType: "video/mp4",
        downloadUrl: data.video_url,
      });
    }

    // Carousel items
    if (data.items && Array.isArray(data.items)) {
      for (const item of data.items) {
        if (item.video_url) {
          formats.push({
            formatId: `carousel-video-${item.type ?? "video"}`,
            quality: item.width && item.height ? `${item.width}x${item.height}` : "original",
            mimeType: "video/mp4",
            downloadUrl: item.video_url,
          });
        }
        if (item.image_url) {
          formats.push({
            formatId: `carousel-image-${item.type ?? "image"}`,
            quality: item.width && item.height ? `${item.width}x${item.height}` : "original",
            mimeType: "image/jpeg",
            downloadUrl: item.image_url,
          });
        }
      }
    }

    return {
      ok: true,
      data: {
        platform: "instagram",
        title: data.caption || data.title,
        thumbnail: data.thumbnail_url || data.thumbnail,
        duration: data.duration,
        formats,
      },
    };
  } catch (err: any) {
    if (err.name === "TimeoutError") {
      return { ok: false, error: "Instagram API request timed out.", errorType: "timeout" };
    }
    return { ok: false, error: "Failed to reach Instagram API.", errorType: "network_error" };
  }
}
