import type { DownloaderResult, DownloaderFormat, Platform } from "./downloader-types";

/**
 * Normalizes provider responses into the unified DownloaderResult structure.
 * All providers return a consistent format to the frontend.
 */
export function normalizeInstagram(data: any): DownloaderResult {
  const formats: DownloaderFormat[] = [];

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
    platform: "instagram",
    title: data.caption || data.title,
    thumbnail: data.thumbnail_url || data.thumbnail,
    duration: data.duration,
    formats,
  };
}

export function normalizeYoutube(data: any): DownloaderResult {
  const formats: DownloaderFormat[] = [];

  // Handle download links (mp4 with quality)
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

  // Audio-only (mp3)
  if (data.audio && data.audio.url) {
    formats.push({
      formatId: "audio-mp3",
      quality: "audio",
      mimeType: "audio/mpeg",
      downloadUrl: data.audio.url,
      fileSize: data.audio.size,
    });
  }

  return {
    platform: "youtube",
    title: data.title || data.name,
    thumbnail: data.thumbnail?.url || data.thumbnail,
    duration: data.duration,
    formats,
  };
}

export function normalizeFacebook(data: any): DownloaderResult {
  const formats: DownloaderFormat[] = [];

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
          mimeType: media.mute ? "video/mp4" : "video/mp4",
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
    platform: "facebook",
    title: data.title || data.description,
    thumbnail: data.thumbnail,
    duration: data.duration,
    formats,
  };
}

export function normalizeResult(platform: Platform, data: any): DownloaderResult {
  switch (platform) {
    case "instagram":
      return normalizeInstagram(data);
    case "youtube":
      return normalizeYoutube(data);
    case "facebook":
      return normalizeFacebook(data);
    default:
      return { platform, formats: [] };
  }
}
