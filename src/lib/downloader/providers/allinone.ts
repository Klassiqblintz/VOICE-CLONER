import type { ProviderResponse, DownloaderResult, DownloaderFormat, Platform } from "../downloader-types";

/**
 * Auto Download All In One (RapidAPI)
 * Host: auto-download-all-in-one.p.rapidapi.com
 * Endpoint: POST /v1/social/autolink  body: { "url": "<post url>" }
 * Returns: { url, title, thumbnail, duration, medias: [{ url, quality, extension, type, size }] }
 */
export async function fetchAllInOne(rawUrl: string, platform: Platform): Promise<ProviderResponse> {
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) {
    return { ok: false, error: "API key not configured. Set RAPIDAPI_KEY in environment.", errorType: "config_error" };
  }

  try {
    const res = await fetch("https://auto-download-all-in-one.p.rapidapi.com/v1/social/autolink", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-rapidapi-key": apiKey,
        "x-rapidapi-host": "auto-download-all-in-one.p.rapidapi.com",
      },
      body: JSON.stringify({ url: rawUrl }),
      signal: AbortSignal.timeout(25000),
    });

    if (res.status === 429) {
      return { ok: false, error: "Download API rate limit reached. Please try again later.", errorType: "rate_limit" };
    }
    if (res.status === 403) {
      const body = await res.json().catch(() => ({} as any));
      const msg = String(body?.message || "");
      if (/not subscribed/i.test(msg)) {
        return {
          ok: false,
          error: "Download API not enabled for this key. Subscribe to Auto Download All In One on RapidAPI.",
          errorType: "config_error",
        };
      }
      return { ok: false, error: msg || "Download API access denied.", errorType: "http_403" };
    }

    const data: any = await res.json().catch(() => null);
    if (!data) {
      return { ok: false, error: `Download API error (${res.status}).`, errorType: `http_${res.status}` };
    }
    if (!res.ok) {
      return {
        ok: false,
        error: data?.message || data?.error || `Download API error (${res.status}).`,
        errorType: `http_${res.status}`,
      };
    }

    const rawMedias: any[] = Array.isArray(data.medias)
      ? data.medias
      : Array.isArray(data.items)
        ? data.items
        : data.video_url || data.videoUrl
          ? [{ url: data.video_url || data.videoUrl, type: "video" }]
          : [];

    const formats: DownloaderFormat[] = [];
    rawMedias.forEach((m, i) => {
      const url: string | undefined = m?.url || m?.video_url || m?.videoUrl || m?.download_url;
      if (!url) return;
      const extRaw = String(m?.extension || m?.ext || guessExt(url) || "").toLowerCase();
      const isAudio = (m?.type || "").toLowerCase() === "audio" || extRaw === "mp3" || extRaw === "m4a" || extRaw === "opus";
      const isImage = (m?.type || "").toLowerCase() === "image" || ["jpg", "jpeg", "png", "webp"].includes(extRaw);
      const ext = extRaw || (isAudio ? "mp3" : isImage ? "jpg" : "mp4");
      const mime = isAudio ? "audio/mpeg" : isImage ? `image/${ext === "jpg" ? "jpeg" : ext}` : "video/mp4";
      formats.push({
        formatId: `${isAudio ? "audio" : isImage ? "image" : "video"}-${m?.quality || ext}-${i}`,
        quality: String(m?.quality || m?.label || m?.resolution || (isAudio ? "audio" : "original")),
        mimeType: mime,
        downloadUrl: url,
        fileSize: typeof m?.size === "number" ? m.size : undefined,
        note: m?.quality ? undefined : `format: ${ext}`,
      });
    });

    if (formats.length === 0) {
      const upstream = data?.message || data?.error || data?.msg;
      return {
        ok: false,
        error: upstream
          ? `No downloadable media found: ${upstream}`
          : "No downloadable media found for this link.",
        errorType: "no_formats",
      };
    }

    const result: DownloaderResult = {
      platform,
      title: data?.title || data?.caption || undefined,
      thumbnail: data?.thumbnail || data?.thumb || data?.thumbnail_url || undefined,
      duration: typeof data?.duration === "number" ? data.duration : undefined,
      formats,
    };

    return { ok: true, data: result };
  } catch (err: any) {
    if (err?.name === "TimeoutError") {
      return { ok: false, error: "Download API request timed out.", errorType: "timeout" };
    }
    return { ok: false, error: "Failed to reach download API.", errorType: "network_error" };
  }
}

function guessExt(url: string): string {
  try {
    const p = new URL(url).pathname.toLowerCase();
    const m = p.match(/\.(mp4|m4a|mp3|webm|jpg|jpeg|png|webp)$/);
    return m ? m[1] : "";
  } catch {
    return "";
  }
}
