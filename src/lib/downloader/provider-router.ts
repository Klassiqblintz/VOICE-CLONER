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
  switch (platform) {
    case "instagram": {
      const apiKey = process.env.INSTAGRAM_DOWNLOADER_API_KEY;
      if (!apiKey) {
        return {
          ok: false,
          error: "Instagram API key not configured. Please set INSTAGRAM_DOWNLOADER_API_KEY in your environment.",
          errorType: "config_error",
          platform,
        };
      }
      return { ...await fetchInstagram(rawUrl), platform };
    }
    case "youtube": {
      const apiKey = process.env.YOUTUBE_DOWNLOADER_API_KEY;
      if (!apiKey) {
        return {
          ok: false,
          error: "YouTube API key not configured. Please set YOUTUBE_DOWNLOADER_API_KEY in your environment.",
          errorType: "config_error",
          platform,
        };
      }
      return { ...await fetchYoutube(rawUrl), platform };
    }
    case "facebook": {
      const apiKey = process.env.FACEBOOK_DOWNLOADER_API_KEY;
      if (!apiKey) {
        return {
          ok: false,
          error: "Facebook API key not configured. Please set FACEBOOK_DOWNLOADER_API_KEY in your environment.",
          errorType: "config_error",
          platform,
        };
      }
      return { ...await fetchFacebook(rawUrl), platform };
    }
    default:
      return {
        ok: false,
        error: "Unsupported platform.",
        errorType: "unsupported_platform",
        platform,
      };
  }
}
