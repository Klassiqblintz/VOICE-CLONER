import type { Platform, ProviderResponse } from "./downloader-types";
import { detectPlatform } from "./url-detection";
import { fetchInstagram } from "./providers/instagram";
import { fetchYoutube } from "./providers/youtube";
import { fetchFacebook } from "./providers/facebook";

/**
 * Routes a URL to the correct provider API.
 * Returns a unified ProviderResponse.
 */
export async function analyzeUrl(rawUrl: string): Promise<ProviderResponse & { platform?: Platform }> {
  const detected = detectPlatform(rawUrl);
  if (!detected) {
    return {
      ok: false,
      error: "Unsupported platform. Supported: YouTube, Instagram, Facebook.",
      errorType: "unsupported_platform",
    };
  }

  const { platform } = detected;

  // X is disabled until a genuinely free API is available
  if (platform === "x") {
    return {
      ok: false,
      error: "X (Twitter) downloads are currently unavailable. We're working on finding a free API provider.",
      errorType: "platform_disabled",
      platform,
    };
  }

  // Ensure API key is configured before calling
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) {
    return {
      ok: false,
      error: "API key not configured. Set RAPIDAPI_KEY in your Vercel environment variables.",
      errorType: "config_error",
      platform,
    };
  }

  switch (platform) {
    case "instagram":
      return { ...await fetchInstagram(rawUrl), platform };
    case "youtube":
      return { ...await fetchYoutube(rawUrl), platform };
    case "facebook":
      return { ...await fetchFacebook(rawUrl), platform };
    default:
      return {
        ok: false,
        error: "Unsupported platform.",
        errorType: "unsupported_platform",
        platform,
      };
  }
}
