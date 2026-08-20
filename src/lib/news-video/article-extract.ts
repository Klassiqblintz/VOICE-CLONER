import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";
import Parser from "rss-parser";

export interface ArticleContent {
  title: string;
  text: string;
  excerpt: string;
  byline?: string;
  siteName?: string;
  ogImage?: string;
  language?: string;
}

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36";

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
    throw new Error(`URL did not return HTML (${contentType})`);
  }
  return await res.text();
}

/** Fetch a rendered markdown version of the page via Jina Reader (handles JS-rendered pages). */
async function fetchViaJina(url: string): Promise<string> {
  const res = await fetch(`https://r.jina.ai/${url}`, {
    headers: { "User-Agent": USER_AGENT, "X-Return-Format": "markdown" },
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Jina Reader failed: ${res.status}`);
  return await res.text();
}

function extractOgImage(html: string, baseUrl: string): string | undefined {
  const m = html.match(/property=["']og:image["']\s+content=["']([^"']+)["']/i);
  if (!m) return undefined;
  try {
    return new URL(m[1], baseUrl).toString();
  } catch {
    return undefined;
  }
}

/** Fallback: turn Jina markdown / raw text into an ArticleContent when Readability fails. */
function fromText(title: string, text: string, siteName?: string, language?: string, ogImage?: string): ArticleContent {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned || cleaned.length < 40) {
    throw new Error("Could not extract article content from this URL. It may be paywalled or JS-rendered.");
  }
  return {
    title: title || "Untitled",
    text: cleaned.slice(0, 6000),
    excerpt: cleaned.slice(0, 300),
    siteName,
    language,
    ogImage,
  };
}

export async function extractFromUrl(url: string): Promise<ArticleContent> {
  const siteName = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return undefined;
    }
  })();

  // 1) Try Readability on the raw HTML
  try {
    const html = await fetchHtml(url);
    const dom = new JSDOM(html, { url, contentType: "text/html" });
    const reader = new Readability(dom.window.document);
    const article = reader.parse();

    const lang = dom.window.document.documentElement.lang;
    const ogSiteName = dom.window.document.querySelector('meta[property="og:site_name"]')?.getAttribute("content");

    if (article && article.textContent && article.textContent.trim().length >= 40) {
      const text = article.textContent.replace(/\s+/g, " ").trim();
      return {
        title: article.title || "Untitled",
        text,
        excerpt: article.excerpt || text.slice(0, 300),
        byline: article.byline || undefined,
        siteName: ogSiteName || siteName,
        ogImage: extractOgImage(html, url),
        language: lang || undefined,
      };
    }

    // 1b) Heuristic: pull text from <p> tags even if Readability bails
    const paragraphs = Array.from(dom.window.document.querySelectorAll("p"))
      .map((p) => p.textContent || "")
      .map((t) => t.replace(/\s+/g, " ").trim())
      .filter((t) => t.length > 40);
    if (paragraphs.length > 0) {
      const text = paragraphs.join(" ").slice(0, 6000);
      const title =
        dom.window.document.querySelector("h1")?.textContent?.trim() ||
        dom.window.document.title ||
        "Untitled";
      return {
        title,
        text,
        excerpt: text.slice(0, 300),
        siteName: ogSiteName || siteName,
        ogImage: extractOgImage(html, url),
        language: lang || undefined,
      };
    }
  } catch (e) {
    if (e instanceof Error && /Failed to fetch|did not return HTML/.test(e.message)) {
      throw e;
    }
  }

  // 2) Fallback: render via Jina Reader (handles JS-rendered / bot-protected pages)
  try {
    const markdown = await fetchViaJina(url);
    const titleMatch = markdown.match(/^Title:\s*(.+)$/m);
    const urlMatch = markdown.match(/^URL Source:\s*(.+)$/m);
    const bodyStart = markdown.indexOf("\n\n", urlMatch ? urlMatch.index! + urlMatch[0].length : 0);
    const body = bodyStart >= 0 ? markdown.slice(bodyStart) : markdown;
    const text = body
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[#>*`~|_-]{2,}/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return fromText(titleMatch?.[1]?.trim() || "", text, siteName, undefined, extractOgImage(markdown, url));
  } catch {
    // fall through to the generic error
  }

  throw new Error("Could not extract article content from this URL. It may be paywalled or JS-rendered.");
}

export interface RssItem {
  title: string;
  link?: string;
  contentSnippet?: string;
  isoDate?: string;
}

export async function extractFromRss(rssUrl: string, limit = 5): Promise<{ feedTitle: string; items: RssItem[] }> {
  const parser = new Parser({
    headers: { "User-Agent": USER_AGENT },
    timeout: 15000,
  });
  const feed = await parser.parseURL(rssUrl);
  const items = (feed.items || []).slice(0, limit).map((item) => ({
    title: item.title || "Untitled",
    link: item.link,
    contentSnippet: item.contentSnippet || item.content?.replace(/<[^>]+>/g, " ").slice(0, 300) || "",
    isoDate: item.isoDate,
  }));
  if (items.length === 0) throw new Error("No items found in this RSS feed.");
  return { feedTitle: feed.title || new URL(rssUrl).hostname, items };
}

export async function fetchArticleFromRssItem(item: RssItem): Promise<ArticleContent> {
  if (!item.link) {
    return {
      title: item.title,
      text: item.contentSnippet || item.title,
      excerpt: item.contentSnippet || item.title,
    };
  }
  try {
    return await extractFromUrl(item.link);
  } catch {
    return {
      title: item.title,
      text: item.contentSnippet || item.title,
      excerpt: item.contentSnippet || item.title,
    };
  }
}