import { z } from "zod";

export const SceneTemplate = z.enum(["hook", "stat-hero", "feature-list", "quote", "outro"]);
export type SceneTemplate = z.infer<typeof SceneTemplate>;

export const WordBoundary = z.object({
  word: z.string(),
  start: z.number(),
  end: z.number(),
});
export type WordBoundary = z.infer<typeof WordBoundary>;

export const VoiceChunk = z.object({
  text: z.string(),
  audioUrl: z.string().optional(),
  duration: z.number().default(4),
  boundaries: z.array(WordBoundary).optional(),
});
export type VoiceChunk = z.infer<typeof VoiceChunk>;

export const BackgroundAsset = z.object({
  kind: z.enum(["video", "image"]),
  url: z.string(),
  previewUrl: z.string().optional(),
  attribution: z.string().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
  kenBurns: z
    .object({
      zoom: z.tuple([z.number(), z.number()]),
      pan: z.tuple([z.number(), z.number()]),
    })
    .optional(),
});
export type BackgroundAsset = z.infer<typeof BackgroundAsset>;

export const SceneBase = z.object({
  id: z.string(),
  type: SceneTemplate,
  duration: z.number().min(2).max(15),
  headline: z.string().optional(),
  body: z.string().optional(),
  background: BackgroundAsset.optional(),
  voice: VoiceChunk.optional(),
});

export const AvatarStyle = z.enum(["studio", "corner", "split", "bottom", "grid", "overlay"]);
export type AvatarStyle = z.infer<typeof AvatarStyle>;

export const ThemeKey = z.enum([
  "news-mono",
  "tech-blue",
  "finance-gold",
  "warning-red",
  "creator-purple",
  "studio-dark",
  "weather-sky",
  "sports-green",
  "health-teal",
  "opinion-rose",
  "community-orange",
  "morning-sun",
  "special-ink",
]);
export type ThemeKey = z.infer<typeof ThemeKey>;

export const AvatarSpec = z.object({
  name: z.string(),
  role: z.string().optional(),
  imageUrl: z.string().optional(),
  videoUrl: z.string().optional(),
  chromaKey: z.boolean().default(false),
  videoLoop: z.boolean().default(true),
});
export type AvatarSpec = z.infer<typeof AvatarSpec>;

export const HookScene = SceneBase.extend({
  type: z.literal("hook"),
  kicker: z.string().optional(),
});
export type HookScene = z.infer<typeof HookScene>;

export const StatHeroScene = SceneBase.extend({
  type: z.literal("stat-hero"),
  stats: z
    .array(z.object({ big: z.string(), label: z.string(), accent: z.boolean().optional() }))
    .min(1)
    .max(4),
});
export type StatHeroScene = z.infer<typeof StatHeroScene>;

export const FeatureListScene = SceneBase.extend({
  type: z.literal("feature-list"),
  features: z.array(z.object({ icon: z.string(), text: z.string() })).min(1).max(5),
});
export type FeatureListScene = z.infer<typeof FeatureListScene>;

export const QuoteScene = SceneBase.extend({
  type: z.literal("quote"),
  quote: z.object({ text: z.string(), author: z.string() }),
});
export type QuoteScene = z.infer<typeof QuoteScene>;

export const OutroScene = SceneBase.extend({
  type: z.literal("outro"),
  cta: z.string().optional(),
  channelName: z.string().optional(),
});
export type OutroScene = z.infer<typeof OutroScene>;

export const Scene = z.discriminatedUnion("type", [
  HookScene,
  StatHeroScene,
  FeatureListScene,
  QuoteScene,
  OutroScene,
]);
export type Scene = z.infer<typeof Scene>;

export const Storyboard = z.object({
  id: z.string(),
  title: z.string(),
  source: z.object({
    kind: z.enum(["url", "rss", "text"]),
    url: z.string().optional(),
    excerpt: z.string().optional(),
  }),
  language: z.string().default("en"),
  scenes: z.array(Scene).min(3).max(8),
  music: z
    .object({
      id: z.string(),
      title: z.string(),
      url: z.string(),
      duration: z.number().optional(),
    })
    .optional(),
  voiceId: z.string().optional(),
  aspectRatio: z.enum(["9:16", "16:9", "1:1"]).default("9:16"),
  fps: z.number().default(24),
  theme: ThemeKey.default("news-mono"),
  templateId: z.string().optional(),
  avatarStyle: AvatarStyle.optional(),
  avatar: AvatarSpec.optional(),
  totalDuration: z.number().optional(),
});
export type Storyboard = z.infer<typeof Storyboard>;

export const RenderJobStatus = z.enum(["queued", "rendering", "done", "error"]);
export type RenderJobStatus = z.infer<typeof RenderJobStatus>;

export const RenderJob = z.object({
  id: z.string(),
  user_id: z.string(),
  storyboard: Storyboard,
  status: RenderJobStatus,
  progress: z.number().default(0),
  output_url: z.string().optional(),
  error: z.string().optional(),
  created_at: z.string(),
});
export type RenderJob = z.infer<typeof RenderJob>;

export const GenerateRequest = z.object({
  url: z.string().url().optional(),
  rssUrl: z.string().url().optional(),
  text: z.string().min(20).optional(),
  language: z.string().default("en"),
});
export type GenerateRequest = z.infer<typeof GenerateRequest>;

export const Voice = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  isCloned: z.boolean().default(false),
  previewUrl: z.string().optional(),
});
export type Voice = z.infer<typeof Voice>;

export const AssetSearchResult = z.object({
  kind: z.enum(["video", "image"]),
  url: z.string(),
  previewUrl: z.string().optional(),
  attribution: z.string().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
});
export type AssetSearchResult = z.infer<typeof AssetSearchResult>;

export const MusicTrack = z.object({
  id: z.string(),
  title: z.string(),
  creator: z.string().optional(),
  url: z.string(),
  duration: z.number().optional(),
});
export type MusicTrack = z.infer<typeof MusicTrack>;

export const TtsRequest = z.object({
  text: z.string().min(1).max(2000),
  voiceId: z.string(),
  speed: z.number().default(1),
});
export type TtsRequest = z.infer<typeof TtsRequest>;

export interface TtsResponse {
  audioBase64: string;
  mimeType: string;
  duration: number;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function sceneDuration(scene: Scene): number {
  return scene.duration;
}

export function totalStoryboardDuration(sb: Storyboard): number {
  return sb.scenes.reduce((acc, s) => acc + sceneDuration(s), 0);
}