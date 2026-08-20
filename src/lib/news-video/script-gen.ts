import { z } from "zod";
import { uid, type Storyboard, type Scene } from "@/lib/news-video/types";
import type { ArticleContent } from "@/lib/news-video/article-extract";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const MODEL = "openai/gpt-oss-120b";

const SystemPrompt = `You are a professional news video scriptwriter for short-form vertical videos (TikTok/Reels/Shorts).

You take a news article and produce a storyboard for a ~60 second video using these scene templates:
1. "hook" - Attention-grabbing opener (3-5s). Fields: kicker (category label), headline (bold claim).
2. "stat-hero" - Big number focus (5-8s). Fields: stats[] (big value, label).
3. "feature-list" - 3-4 quick bullets (6-8s). Fields: features[] (icon name from: zap, globe, shield, clock, trending-up, users, database, alert-triangle, check, x, dollar-sign, percent, sparkles, cpu, phone, money, heart, star).
4. "quote" - Pull quote with attribution (5-7s). Fields: quote (text, author).
5. "outro" - CTA + channel branding (3-5s). Fields: cta, channelName.

RULES:
- Total duration must be between 55 and 70 seconds. Aim for exactly ~60s.
- Each scene MUST have a "voice" object with "text" (the narration, 20-40 words) and estimated "duration" in seconds matching the scene.
- Narration must be concise, punchy, conversational - written for voiceover.
- Use facts ONLY from the provided article. No invented claims. If the article lacks numbers, do not invent stats - use a feature-list or quote scene instead.
- Background music: suggest nothing (the user picks music separately).
- Output STRICT JSON matching this Zod schema:
{
  "title": string,
  "language": "en",
  "scenes": [
    {
      "type": "hook", "duration": number, "kicker": string, "headline": string,
      "voice": { "text": string, "duration": number }
    },
    {
      "type": "stat-hero", "duration": number, "headline": string,
      "stats": [{ "big": string, "label": string, "accent": boolean }],
      "voice": { "text": string, "duration": number }
    },
    {
      "type": "feature-list", "duration": number, "headline": string,
      "features": [{ "icon": string, "text": string }],
      "voice": { "text": string, "duration": number }
    },
    {
      "type": "quote", "duration": number, "headline": string,
      "quote": { "text": string, "author": string },
      "voice": { "text": string, "duration": number }
    },
    {
      "type": "outro", "duration": number, "cta": string, "channelName": string,
      "voice": { "text": string, "duration": number }
    }
  ]
}
- Use 3-6 scenes total. A typical 60s video: hook + stat-hero + feature-list + quote + outro.
- "headline" is optional text shown on screen for that scene (short, 2-6 words, ALL CAPS not required).
- Do not include markdown, comments, or trailing text. Only the JSON object.`;

const RawSceneSchema = z.object({
  type: z.enum(["hook", "stat-hero", "feature-list", "quote", "outro"]),
  duration: z.number().min(2).max(15),
  headline: z.string().optional(),
  kicker: z.string().optional(),
  stats: z
    .array(z.object({ big: z.string(), label: z.string(), accent: z.boolean().optional() }))
    .optional(),
  features: z.array(z.object({ icon: z.string(), text: z.string() })).optional(),
  quote: z.object({ text: z.string(), author: z.string() }).optional(),
  cta: z.string().optional(),
  channelName: z.string().optional(),
  voice: z
    .object({
      text: z.string(),
      duration: z.number().min(0).max(120),
    })
    .optional(),
});

const RawStoryboardSchema = z.object({
  title: z.string(),
  language: z.string().default("en"),
  scenes: z.array(RawSceneSchema).min(3).max(8),
});

function buildArticleDigest(article: ArticleContent): string {
  const parts = [
    `TITLE: ${article.title}`,
    article.byline ? `BYLINE: ${article.byline}` : "",
    article.siteName ? `SOURCE: ${article.siteName}` : "",
    "",
    "ARTICLE BODY:",
    article.text.slice(0, 6000),
  ];
  return parts.filter(Boolean).join("\n");
}

function parseJsonLoose(text: string): unknown {
  const cleaned = text
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("No JSON object found in model output");
  }
  return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
}

function toScene(raw: z.infer<typeof RawSceneSchema>): Scene {
  const base = {
    id: uid(),
    type: raw.type,
    duration: Math.min(15, Math.max(2, Math.round(raw.duration))),
    headline: raw.headline,
    voice: raw.voice
      ? { text: raw.voice.text, duration: Math.min(15, Math.max(1, Math.round(raw.voice.duration))) }
      : undefined,
  } as Scene;

  switch (raw.type) {
    case "hook":
      return { ...base, type: "hook", kicker: raw.kicker || "Breaking News" } as Scene;
    case "stat-hero":
      return {
        ...base,
        type: "stat-hero",
        stats:
          raw.stats?.slice(0, 4).map((s) => ({ big: s.big, label: s.label, accent: !!s.accent })) || [
            { big: "?", label: "No data available" },
          ],
      } as Scene;
    case "feature-list":
      return {
        ...base,
        type: "feature-list",
        features:
          raw.features?.slice(0, 5).map((f) => ({ icon: f.icon || "check", text: f.text })) || [],
      } as Scene;
    case "quote":
      return {
        ...base,
        type: "quote",
        quote: raw.quote || { text: "No quote available", author: "Unknown" },
      } as Scene;
    case "outro":
      return {
        ...base,
        type: "outro",
        cta: raw.cta || "Follow for more updates",
        channelName: raw.channelName || "Klassiq News",
      } as Scene;
  }
}

export async function generateStoryboard(article: ArticleContent, language: string = "en"): Promise<Storyboard> {
  if (!GROQ_API_KEY) throw new Error("GROQ_API_KEY is not configured");

  const digest = buildArticleDigest(article);
  const languageHint =
    language !== "en" ? `\nWrite the narration and on-screen text in ${language} (ISO code ${language}).` : "";

  const resp = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.7,
      max_tokens: 3000,
      messages: [
        { role: "system", content: SystemPrompt + languageHint },
        { role: "user", content: digest },
      ],
    }),
    signal: AbortSignal.timeout(60000),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    console.error("Groq storyboard error:", resp.status, errText);
    if (resp.status === 429) throw new Error("Rate limit reached, try again shortly");
    if (resp.status === 404) throw new Error("Script generation failed: model unavailable (404)");
    throw new Error(`Script generation failed (${resp.status})`);
  }

  const json = await resp.json();
  const content: string = json?.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty response from Groq");

  const raw = RawStoryboardSchema.parse(parseJsonLoose(content));

  const scenes = raw.scenes.map(toScene);
  const totalDuration = scenes.reduce((a, s) => a + s.duration, 0);

  return {
    id: uid(),
    title: raw.title || article.title,
    source: {
      kind: "url",
      excerpt: article.excerpt.slice(0, 300),
    },
    language: raw.language || language || "en",
    scenes,
    totalDuration,
    aspectRatio: "9:16",
    fps: 24,
    theme: "news-mono",
  };
}