import { lookup } from "dns/promises";
import { isIP } from "net";

/**
 * Strict allowlist of platform hostnames. Only exact matches of these
 * hostnames are accepted — substring matching is rejected to prevent
 * SSRF and domain-confusion attacks (e.g. instagram.evil.com).
 */
const ALLOWED_HOSTNAMES: Record<string, string[]> = {
  youtube: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "music.youtube.com"],
  instagram: ["instagram.com", "www.instagram.com"],
  facebook: ["facebook.com", "www.facebook.com", "fb.watch"],
  x: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
};

export function detectPlatform(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  for (const [platform, hosts] of Object.entries(ALLOWED_HOSTNAMES)) {
    if (hosts.includes(host)) {
      return platform;
    }
  }
  return null;
}

function isPublicIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const parts = ip.split(".");
    if (parts.length !== 4) return false;
    const a = parseInt(parts[0], 10);
    if (a === 10 || a === 127) return false;
    if (a === 172 && parseInt(parts[1], 10) >= 16 && parseInt(parts[1], 10) <= 31) return false;
    if (a === 192 && parseInt(parts[1], 10) === 168) return false;
    if (a === 169 && parts[1] === "254") return false;
    return true;
  }
  // IPv6
  if (ip.includes("::1") || ip.startsWith("fe80") || ip.startsWith("fc") || ip.startsWith("ff")) return false;
  return true;
}

export async function validateMediaUrl(rawUrl: string): Promise<{
  ok: boolean;
  url?: URL;
  platform?: string;
  reason?: string;
}> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "Invalid URL format" };
  }

  // Only HTTP/HTTPS — reject ftp, file, data, etc.
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "Only HTTP and HTTPS are allowed" };
  }

  // Reject unexpected ports (only default ports allowed)
  const port = url.port;
  if (port && port !== "80" && port !== "443") {
    return { ok: false, reason: "Custom ports are not allowed" };
  }

  const host = url.hostname.toLowerCase();

  // Platform must be explicitly allow-listed
  const platform = detectPlatform(url);
  if (!platform) {
    return { ok: false, reason: "Unsupported platform. Allowed: YouTube, Instagram, Facebook, X (Twitter)" };
  }

  // SSRF protection: resolve hostname and check resolved IPs
  try {
    if (isIP(host)) {
      if (!isPublicIp(host)) {
        return { ok: false, reason: "Private or internal IP addresses are not allowed" };
      }
    } else {
      const { lookup } = await import("dns/promises");
      const addresses = await lookup(host, { all: true });
      if (addresses.length === 0 || !addresses.some((addr) => isPublicIp(addr.address))) {
        return { ok: false, reason: "Hostname resolves to private/internal IP addresses" };
      }
    }
  } catch {
    return { ok: false, reason: "Could not resolve hostname" };
  }

  return { ok: true, url, platform };
}
