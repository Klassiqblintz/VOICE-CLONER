import type { ProviderResponse, DownloaderResult } from "../downloader-types";

/**
 * Facebook Video & Reel Downloader API (huuhuybn)
 * Host: facebook-video-reel-downloader.p.rapidapi.com
 * Endpoint: POST /api/v1/rapid/facebook
 * Body: { url: "<facebook url>" }
 * Returns: links.sd, links.hd, links.audio, medias[], title, thumbnail, duration
 */
export async function fetchFacebook(url: string): Promise<ProviderResponse> {
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) {
    return { ok: false, error: "API key not configured. Set RAPIDAPI_KEY in environment.", errorType: "config_error" };
  }

  try {
    const apiUrl = "https://facebook-video-reel-downloader.p.rapidapi.com/api/v1/rapid/facebook";

    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "x-rapidapi-key": apiKey,
        "x-rapidapi-host": "facebook-video-reel-downloader.p.rapidapi.com",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(20000),
    });

    if (res.status === 429) {
      return { ok: false, error: "Facebook API rate limit reached. Please try again later.", errorType: "rate_limit" };
    }
    if (res.status === 404) {
      return { ok: false, error: "Facebook post not found or is private.", errorType: "not_found" };
    }
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return {
        ok: false,
        error: body.error || body.message || `Facebook API error (${res.status})`,
        errorType: `http_${res.status}`,
      };
    }

    const data = await res.json();
    const formats: DownloaderResult["formats"] = [];

    // SD and HD links with audio
    if (data.links) {
      if (data.links.sd) {
        formats.push({
          formatId: "sd-mp4",
          quality: "360p",
          mimeType: "video/mp4",
          downloadUrl: data.links.sd,
        });
      }
      if (data.links.hd) {
        formats.push({
          formatId: "hd-mp4",
          quality: "720p",
          mimeType: "video/mp4",
          downloadUrl: data.links.hd,
        });
      }
      if (data.links.audio) {
        formats.push({
          formatId: "audio-mp4",
          quality: "audio",
          mimeType: "audio/mpeg",
          downloadUrl: data.links.audio,
        });
      }
    }

    // Medias array (for DASH tracks)
    if (data.medias && Array.isArray(data.medias)) {
      for (const media of data.medias) {
        if (media.type === "video" && media.url) {
          formats.push({
            formatId: `video-${media.quality || "unknown"}`,
            quality: media.quality || "unknown",
            mimeType: "video/mp4",
            downloadUrl: media.url,
          });
        } else if (media.type === "audio" && media.url) {
          formats.push({
            formatId: `audio-${media.quality || "unknown"}`,
            quality: media.quality || "audio",
            mimeType: "audio/mpeg",
            downloadUrl: media.url,
          });
        }
      }
    }

    return {
      ok: true,
      data: {
        platform: "facebook",
        title: data.title || data.description,
        thumbnail: data.thumbnail,
        duration: data.duration,
        formats,
      },
    };
  } catch (err: any) {
    if (err.name === "TimeoutError") {
      return { ok: false, error: "Facebook API request timed out.", errorType: "timeout" };
    }
    return { ok: false, error: "Failed to reach Facebook API.", errorType: "network_error" };
  }
}
