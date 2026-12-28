import type { ProviderResponse, DownloaderResult } from "../downloader-types";

/**
 * Instagram Reels Downloader API (APIWren)
 * Host: instagram-reels-downloader.p.rapidapi.com
 * Endpoint: GET /reel
 * Params: url (Instagram post URL) or shortcode
 * Returns: video_url, thumbnail_url, caption, items[] (carousel), duration, etc.
 * Error format: {"success": false, "error": {"code", "message", "hint"}} with HTTP 200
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
    if (res.status === 502) {
      return { ok: false, error: "Instagram is temporarily unavailable. Please try again later.", errorType: "upstream_error" };
    }
    if (res.status === 503) {
      return { ok: false, error: "Instagram is temporarily unavailable. Please try again later.", errorType: "temporarily_unavailable" };
    }

    const data = await res.json();

    // Check for error in response body (API returns HTTP 200 even for errors)
    if (data.success === false || data.error) {
      const errorCode = data.error?.code || "unknown";
      const errorMessage = data.error?.message || "Instagram API returned an error.";

      // Map error codes to friendly messages
      if (errorCode === "not_found") {
        return { ok: false, error: "Instagram post not found or is private.", errorType: "not_found" };
      }
      if (errorCode === "restricted") {
        return { ok: false, error: "This Instagram post is restricted (age or region).", errorType: "restricted" };
      }
      if (errorCode === "invalid_input") {
        return { ok: false, error: "Invalid Instagram URL format.", errorType: "invalid_input" };
      }
      return { ok: false, error: errorMessage, errorType: `api_${errorCode}` };
    }

    // Extract formats
    const formats: DownloaderResult["formats"] = [];

    // Main video (MP4 with audio)
    if (data.video_url) {
      formats.push({
        formatId: "video-mp4",
        quality: data.width && data.height ? `${data.width}x${data.height}` : "720p",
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

    if (formats.length === 0) {
      return { ok: false, error: "No downloadable media found in this Instagram post.", errorType: "no_formats" };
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
