import { uid } from "@/lib/news-video/types";
import type { Storyboard, Scene, ThemeKey, AvatarStyle } from "@/lib/news-video/types";

export interface NewsTemplate {
  id: string;
  label: string;
  description: string;
  theme: import("@/lib/news-video/types").ThemeKey;
  avatarStyle: import("@/lib/news-video/types").AvatarStyle;
  avatarName: string;
  avatarRole: string;
  avatarVideoUrl: string;
  avatarChromaKey: boolean;
  suggestedTitle: string;
  scenes: TemplateSceneDef[];
}

export interface TemplateSceneDef {
  type: "hook" | "stat-hero" | "feature-list" | "quote" | "outro";
  duration: number;
  headline?: string;
  kicker?: string;
  voiceText: string;
  stats?: { big: string; label: string; accent?: boolean }[];
  features?: { icon: string; text: string }[];
  quote?: { text: string; author: string };
  cta?: string;
  channelName?: string;
}

const STOCK_ANCHORS = {
  maleDesk: {
    url: "https://assets.mixkit.co/videos/24263/24263-720.mp4",
    name: "James Anderson",
    role: "Senior Anchor",
    chromaKey: true,
  },
  maleTablet: {
    url: "https://assets.mixkit.co/videos/24155/24155-720.mp4",
    name: "David Chen",
    role: "News Presenter",
    chromaKey: true,
  },
  maleEnergetic: {
    url: "https://assets.mixkit.co/videos/24401/24401-720.mp4",
    name: "Marcus Webb",
    role: "Breaking News Anchor",
    chromaKey: true,
  },
  femaleStudio: {
    url: "https://assets.mixkit.co/videos/28292/28292-720.mp4",
    name: "Sarah Mitchell",
    role: "Evening Anchor",
    chromaKey: true,
  },
  femaleReporter: {
    url: "https://assets.mixkit.co/videos/28293/28293-720.mp4",
    name: "Elena Rodriguez",
    role: "Field Reporter",
    chromaKey: true,
  },
};

export const NEWS_TEMPLATES: NewsTemplate[] = [
  {
    id: "classic-news-report",
    label: "Classic News Report",
    description: "Traditional TV news format with anchor at desk, report segments, and field reporters. Matches FlexClip-style template.",
    theme: "studio-dark",
    avatarStyle: "studio",
    avatarName: STOCK_ANCHORS.maleDesk.name,
    avatarRole: STOCK_ANCHORS.maleDesk.role,
    avatarVideoUrl: STOCK_ANCHORS.maleDesk.url,
    avatarChromaKey: STOCK_ANCHORS.maleDesk.chromaKey,
    suggestedTitle: "Evening News Report",
    scenes: [
      {
        type: "hook",
        duration: 8,
        kicker: "TOP STORIES",
        headline: "Major developments across the globe tonight",
        voiceText: "Good evening. I'm James Anderson. Major developments unfolding across the globe tonight — from economic shifts to breakthrough discoveries. Here's what you need to know.",
      },
      {
        type: "stat-hero",
        duration: 12,
        headline: "Key Numbers at a Glance",
        voiceText: "Let's start with the numbers that matter. Markets up three percent. Unemployment at a historic low of three point four percent. And inflation cooling for the third straight month.",
        stats: [
          { big: "+3.2%", label: "Markets", accent: true },
          { big: "3.4%", label: "Unemployment" },
          { big: "−0.8%", label: "Inflation", accent: true },
        ],
      },
      {
        type: "feature-list",
        duration: 15,
        headline: "Today's Top Headlines",
        voiceText: "Our top stories tonight: the landmark climate agreement signed by twenty nations. A breakthrough in quantum computing that could change everything. And the sports championship that went down to the final second.",
        features: [
          { icon: "globe", text: "Historic climate accord signed by 20 nations" },
          { icon: "cpu", text: "Quantum computing milestone achieved" },
          { icon: "star", text: "Championship finals decided in overtime" },
          { icon: "trending-up", text: "Tech sector leads market rally" },
        ],
      },
      {
        type: "quote",
        duration: 10,
        voiceText: "As one world leader put it, this agreement marks a turning point for our planet.",
        quote: { text: "This agreement marks a turning point for our planet and future generations.", author: "World Leader" },
      },
      {
        type: "outro",
        duration: 8,
        cta: "Stay informed. Stay ahead.",
        channelName: "Global News Network",
        voiceText: "That's our broadcast for tonight. I'm James Anderson. Stay informed, stay ahead. Good night.",
      },
    ],
  },
  {
    id: "solo-newscast",
    label: "Solo Newscast",
    description: "Single anchor delivering a complete newscast from the studio desk. Clean, authoritative, personal — like a school contest broadcast.",
    theme: "news-mono",
    avatarStyle: "corner",
    avatarName: STOCK_ANCHORS.maleTablet.name,
    avatarRole: STOCK_ANCHORS.maleTablet.role,
    avatarVideoUrl: STOCK_ANCHORS.maleTablet.url,
    avatarChromaKey: STOCK_ANCHORS.maleTablet.chromaKey,
    suggestedTitle: "Daily Briefing",
    scenes: [
      {
        type: "hook",
        duration: 7,
        kicker: "DAILY BRIEFING",
        headline: "Your essential morning update in five minutes",
        voiceText: "Good morning. I'm David Chen with your daily briefing. Here are the essential stories you need to start your day, all in the next five minutes.",
      },
      {
        type: "stat-hero",
        duration: 10,
        headline: "Overnight Markets & Data",
        voiceText: "Overnight, Asian markets closed mixed. The dollar strengthened against major currencies. And the latest jobs report shows continued resilience in the labor market.",
        stats: [
          { big: "−0.4%", label: "Nikkei 225" },
          { big: "+0.2%", label: "S&P Futures", accent: true },
          { big: "104.2", label: "Dollar Index" },
        ],
      },
      {
        type: "feature-list",
        duration: 14,
        headline: "Three Stories You Can't Miss",
        voiceText: "First, the new infrastructure bill passes the senate with bipartisan support. Second, a major tech company announces layoffs affecting ten thousand workers. Third, the weather system bringing severe storms to the midwest.",
        features: [
          { icon: "shield", text: "Infrastructure bill clears Senate 68–32" },
          { icon: "alert-triangle", text: "Tech giant announces 10K layoffs" },
          { icon: "cloud", text: "Severe weather outbreak in Midwest" },
        ],
      },
      {
        type: "quote",
        duration: 9,
        voiceText: "The senator emphasized that this investment will create jobs for decades to come.",
        quote: { text: "This investment will create jobs for decades to come and modernize our infrastructure.", author: "Senator J. Martinez" },
      },
      {
        type: "outro",
        duration: 6,
        cta: "Subscribe for daily briefings",
        channelName: "Chen Daily",
        voiceText: "That's your daily briefing. I'm David Chen. Subscribe for more. Have a great day.",
      },
    ],
  },
  {
    id: "breaking-news-intro",
    label: "Breaking News Intro",
    description: "High-impact breaking news opener with dramatic typography, urgency graphics, and energetic anchor. Matches After Effects template style.",
    theme: "warning-red",
    avatarStyle: "overlay",
    avatarName: STOCK_ANCHORS.maleEnergetic.name,
    avatarRole: STOCK_ANCHORS.maleEnergetic.role,
    avatarVideoUrl: STOCK_ANCHORS.maleEnergetic.url,
    avatarChromaKey: STOCK_ANCHORS.maleEnergetic.chromaKey,
    suggestedTitle: "BREAKING: Major Story Developing",
    scenes: [
      {
        type: "hook",
        duration: 6,
        kicker: "BREAKING NEWS",
        headline: "Major Story Developing Right Now",
        voiceText: "We begin with breaking news. A major story is developing right now. Our teams are on the ground bringing you the latest.",
      },
      {
        type: "stat-hero",
        duration: 8,
        headline: "What We Know So Far",
        voiceText: "Here's what we can confirm at this hour. The event occurred at approximately two PM local time. Emergency services are on scene. Authorities have established a perimeter.",
        stats: [
          { big: "2:00 PM", label: "Time of Event", accent: true },
          { big: "500+", label: "Responders" },
          { big: "ONGOING", label: "Investigation", accent: true },
        ],
      },
      {
        type: "feature-list",
        duration: 12,
        headline: "Live Updates",
        voiceText: "We're getting live updates from our correspondents. Witnesses describe a chaotic scene. Officials urge the public to avoid the area. We'll bring you new information the moment we have it.",
        features: [
          { icon: "alert-triangle", text: "Witnesses report chaotic scene" },
          { icon: "shield", text: "Authorities urge public to avoid area" },
          { icon: "clock", text: "Press conference scheduled in 30 min" },
        ],
      },
      {
        type: "quote",
        duration: 7,
        voiceText: "The police chief stated the situation is contained but fluid.",
        quote: { text: "The situation is contained but remains fluid. We are investigating all angles.", author: "Police Chief" },
      },
      {
        type: "outro",
        duration: 5,
        cta: "Stay with us for continuous coverage",
        channelName: "Breaking News Now",
        voiceText: "Stay with us for continuous coverage. I'm Marcus Webb. We'll be right back with more.",
      },
    ],
  },
  {
    id: "evening-news",
    label: "Evening News",
    description: "Polished evening broadcast with studio anchor, in-depth segments, and professional presentation.",
    theme: "finance-gold",
    avatarStyle: "studio",
    avatarName: STOCK_ANCHORS.femaleStudio.name,
    avatarRole: STOCK_ANCHORS.femaleStudio.role,
    avatarVideoUrl: STOCK_ANCHORS.femaleStudio.url,
    avatarChromaKey: STOCK_ANCHORS.femaleStudio.chromaKey,
    suggestedTitle: "Evening Edition",
    scenes: [
      {
        type: "hook",
        duration: 8,
        kicker: "EVENING EDITION",
        headline: "The stories that shaped your day",
        voiceText: "Good evening. I'm Sarah Mitchell. The stories that shaped your day — from Capitol Hill to your neighborhood. Let's begin.",
      },
      {
        type: "stat-hero",
        duration: 11,
        headline: "Market Close & Economic Indicators",
        voiceText: "Markets closed higher today with the Dow gaining two hundred points. The Federal Reserve signaled patience on rates. Consumer confidence rose to a six-month high.",
        stats: [
          { big: "+203", label: "Dow Jones", accent: true },
          { big: "4.8%", label: "GDP Growth", accent: true },
          { big: "72", label: "Consumer Confidence" },
        ],
      },
      {
        type: "feature-list",
        duration: 14,
        headline: "In-Depth: Policy & Community",
        voiceText: "Tonight our in-depth coverage: the new education reform bill and what it means for families. A local community's fight to save their historic district. And the medical breakthrough giving hope to millions.",
        features: [
          { icon: "database", text: "Education reform: impact on local schools" },
          { icon: "heart", text: "Community rallies to save historic district" },
          { icon: "sparkles", text: "Gene therapy breakthrough for rare disease" },
        ],
      },
      {
        type: "quote",
        duration: 9,
        voiceText: "The lead researcher called it the most significant advance in twenty years.",
        quote: { text: "This is the most significant advance in twenty years. It changes everything.", author: "Dr. A. Kowalski, Lead Researcher" },
      },
      {
        type: "outro",
        duration: 7,
        cta: "Join us tomorrow at 6",
        channelName: "Evening Edition",
        voiceText: "Thank you for joining us this evening. I'm Sarah Mitchell. We'll be back tomorrow at six. Good night.",
      },
    ],
  },
  {
    id: "morning-show",
    label: "Morning Show",
    description: "Bright, energetic morning broadcast with friendly anchor, lifestyle segments, and upbeat pacing.",
    theme: "morning-sun",
    avatarStyle: "bottom",
    avatarName: STOCK_ANCHORS.femaleReporter.name,
    avatarRole: STOCK_ANCHORS.femaleReporter.role,
    avatarVideoUrl: STOCK_ANCHORS.femaleReporter.url,
    avatarChromaKey: STOCK_ANCHORS.femaleReporter.chromaKey,
    suggestedTitle: "Good Morning Live",
    scenes: [
      {
        type: "hook",
        duration: 7,
        kicker: "GOOD MORNING",
        headline: "Start your day with a smile",
        voiceText: "Good morning! I'm Elena Rodriguez, and welcome to Good Morning Live. It's a beautiful day to start your week. Let's dive in.",
      },
      {
        type: "stat-hero",
        duration: 9,
        headline: "Morning Vibe Check",
        voiceText: "Weather looks gorgeous — sunny and seventy-two degrees. Traffic is flowing smoothly on all major routes. And coffee prices? Down five percent this month.",
        stats: [
          { big: "72°F", label: "Today's High", accent: true },
          { big: "☀️", label: "Sunny Skies" },
          { big: "−5%", label: "Coffee Prices", accent: true },
        ],
      },
      {
        type: "feature-list",
        duration: 13,
        headline: "Your Morning Essentials",
        voiceText: "Today we're talking about the morning routine that boosts productivity by forty percent. The viral recipe everyone's making this week. And the local festival you won't want to miss.",
        features: [
          { icon: "trending-up", text: "5-minute routine boosts productivity 40%" },
          { icon: "sparkles", text: "Viral baked oats recipe takes over TikTok" },
          { icon: "star", text: "Riverside Jazz Festival this weekend" },
        ],
      },
      {
        type: "quote",
        duration: 8,
        voiceText: "The wellness expert says small changes make the biggest difference.",
        quote: { text: "Small, consistent changes make the biggest difference. Start with just five minutes.", author: "Dr. Maya Patel, Wellness Expert" },
      },
      {
        type: "outro",
        duration: 6,
        cta: "Smile — it's contagious!",
        channelName: "Good Morning Live",
        voiceText: "Thanks for starting your day with us. I'm Elena Rodriguez. Smile — it's contagious! See you tomorrow.",
      },
    ],
  },
];

export function makeStoryboardFromTemplate(template: NewsTemplate): Storyboard {
  const rawScenes = template.scenes.map((d) => {
    const base = {
      id: uid(),
      type: d.type,
      duration: d.duration,
      headline: d.headline,
      voice: { text: d.voiceText, duration: d.duration },
    };
    switch (d.type) {
      case "hook":
        return { ...base, type: "hook", kicker: d.kicker } as Scene;
      case "stat-hero":
        return { ...base, type: "stat-hero", stats: d.stats || [{ big: "?", label: "No data" }] } as Scene;
      case "feature-list":
        return { ...base, type: "feature-list", features: d.features || [] } as Scene;
      case "quote":
        return { ...base, type: "quote", quote: d.quote || { text: "Quote", author: "Source" } } as Scene;
      case "outro":
        return { ...base, type: "outro", cta: d.cta, channelName: d.channelName } as Scene;
    }
  });

  // Scale scene durations so the video lands in the 55-70s range (~60s target)
  const rawTotal = rawScenes.reduce((a, s) => a + s.duration, 0);
  const target = 60;
  const scale = rawTotal > 0 ? target / rawTotal : 1;
  const scenes = rawScenes.map((s) => {
    const scaled = Math.round(s.duration * scale);
    const duration = Math.min(15, Math.max(2, scaled));
    return { ...s, duration, voice: { ...s.voice, duration } } as Scene;
  });

  const totalDuration = scenes.reduce((a, s) => a + s.duration, 0);
  return {
    id: uid(),
    title: template.suggestedTitle,
    source: { kind: "url" as const },
    language: "en",
    scenes,
    totalDuration,
    aspectRatio: "9:16" as const,
    fps: 24,
    theme: template.theme,
    templateId: template.id,
    avatarStyle: template.avatarStyle,
    avatar: {
      name: template.avatarName,
      role: template.avatarRole,
      videoUrl: template.avatarVideoUrl,
      chromaKey: template.avatarChromaKey,
      videoLoop: true,
    },
  };
}