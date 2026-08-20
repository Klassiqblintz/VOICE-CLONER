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

function extractOgImage(html: string, baseUrl: string): string | undefined {
  const m = html.match(/property=["']og:image["']\s+content=["']([^"']+)["']/i);
  if (!m) return undefined;
  try {
    return new URL(m[1], baseUrl).toString();
  } catch {
    return undefined;
  }
}

export async function extractFromUrl(url: string): Promise<ArticleContent> {
  const html = await fetchHtml(url);
  const dom = new JSDOM(html, { url, contentType: "text/html" });
  const reader = new Readability(dom.window.document);
  const article = reader.parse();

  const lang = dom.window.document.documentElement.lang;
  const siteName =
    dom.window.document.querySelector('meta[property="og:site_name"]')?.getAttribute("content") ||
    new URL(url).hostname.replace(/^www\./, "");

  if (!article || !article.textContent) {
    throw new Error("Could not extract article content from this URL. It may be paywalled or JS-rendered.");
  }

  const text = article.textContent.replace(/\s+/g, " ").trim();

  return {
    title: article.title || "Untitled",
    text,
    excerpt: article.excerpt || text.slice(0, 300),
    byline: article.byline || undefined,
    siteName,
    ogImage: extractOgImage(html, url),
    language: lang || undefined,
  };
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