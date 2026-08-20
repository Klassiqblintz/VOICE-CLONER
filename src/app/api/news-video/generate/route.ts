import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { generateStoryboard } from "@/lib/news-video/script-gen";
import {
  extractFromUrl,
  extractFromRss,
  fetchArticleFromRssItem,
} from "@/lib/news-video/article-extract";
import { GenerateRequest } from "@/lib/news-video/types";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    throw e;
  }

  let body;
  try {
    body = GenerateRequest.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Provide url, rssUrl, or text (min 20 chars)" }, { status: 400 });
  }

  try {
    let article;

    if (body.rssUrl) {
      const { items } = await extractFromRss(body.rssUrl, 5);
      const item = items[0];
      article = await fetchArticleFromRssItem(item);
    } else if (body.url) {
      article = await extractFromUrl(body.url);
    } else if (body.text) {
      article = {
        title: body.text.trim().split("\n")[0].slice(0, 80) || "Untitled",
        text: body.text.trim(),
        excerpt: body.text.trim().slice(0, 300),
      };
    } else {
      return NextResponse.json({ error: "Provide url, rssUrl, or text" }, { status: 400 });
    }

    const storyboard = await generateStoryboard(article, body.language);
    return NextResponse.json({ storyboard });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Generation failed";
    console.error("generate route error:", message);
    const status = message.includes("Rate limit") ? 429 : message.includes("configured") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}