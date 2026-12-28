import type { Platform } from "./downloader-types";

/**
 * Strict hostname allowlist per platform. Exact match only — no substring matching.
 */
const HOSTNAME_ALLOWLIST: Record<Platform, string[]> = {
  youtube: [
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "youtu.be",
    "music.youtube.com",
  ],
  instagram: [
    "instagram.com",
    "www.instagram.com",
  ],
  facebook: [
    "facebook.com",
    "www.facebook.com",
    "fb.watch",
    "m.facebook.com",
    "web.facebook.com",
  ],
  x: [
    "x.com",
    "www.x.com",
    "twitter.com",
    "www.twitter.com",
  ],
};

export function detectPlatform(rawUrl: string): { platform: Platform; url: URL } | null {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  // Only HTTP/HTTPS
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return null;
  }

  // Reject non-default ports
  if (url.port && url.port !== "80" && url.port !== "443") {
    return null;
  }

  const host = url.hostname.toLowerCase();

  for (const [platform, hosts] of Object.entries(HOSTNAME_ALLOWLIST)) {
    if (hosts.includes(host)) {
      return { platform: platform as Platform, url };
    }
  }

  return null;
}
