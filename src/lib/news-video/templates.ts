import { uid, type AvatarStyle, type Scene, type SceneTemplate, type Storyboard, type ThemeKey } from "@/lib/news-video/types";

export interface SceneDraft {
  type: SceneTemplate;
  duration: number;
  headline?: string;
  kicker?: string;
  body?: string;
  stats?: { big: string; label: string; accent?: boolean }[];
  features?: { icon: string; text: string }[];
  quote?: { text: string; author: string };
  cta?: string;
  channelName?: string;
  voiceText: string;
}

export interface NewsTemplate {
  id: string;
  name: string;
  tagline: string;
  category: string;
  theme: ThemeKey;
  avatarStyle: AvatarStyle;
  avatarName: string;
  avatarRole: string;
  accent: string;
  suggestedTitle: string;
  scenes: SceneDraft[];
}

export const NEWS_TEMPLATES: NewsTemplate[] = [
  {
    id: "breaking-news",
    name: "Breaking News",
    tagline: "Urgent ticker + studio anchor",
    category: "Hard News",
    theme: "warning-red",
    avatarStyle: "studio",
    avatarName: "Alex Carter",
    avatarRole: "Lead Anchor",
    accent: "#ef4444",
    suggestedTitle: "BREAKING: [Headline Here]",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "Breaking News",
        headline: "BREAKING: MAJOR STORY UNFOLDS",
        voiceText:
          "We are interrupting regular programming with breaking news out of the capital tonight.",
      },
      {
        type: "stat-hero",
        duration: 7,
        headline: "The Key Numbers",
        stats: [
          { big: "12", label: "Minutes ago", accent: true },
          { big: "3", label: "Locations affected" },
        ],
        voiceText:
          "Officials confirm the event began roughly twelve minutes ago, with three locations now affected.",
      },
      {
        type: "feature-list",
        duration: 8,
        headline: "What We Know",
        features: [
          { icon: "alert-triangle", text: "Emergency services are on scene" },
          { icon: "users", text: "Crowds being moved to safety" },
          { icon: "clock", text: "Updates every 15 minutes" },
        ],
        voiceText:
          "Here is what we know so far. Emergency services are on scene, crowds are being moved to safety, and we will bring you updates every fifteen minutes.",
      },
      {
        type: "quote",
        duration: 6,
        quote: {
          text: "Our priority right now is the safety of everyone involved.",
          author: "Local Official",
        },
        voiceText:
          "A local official said their priority right now is the safety of everyone involved.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "Stay with us for live updates",
        channelName: "Klassiq News",
        voiceText:
          "Stay with us for live updates as this story develops. We will be right back.",
      },
    ],
  },
  {
    id: "studio-interview",
    name: "Studio Interview",
    tagline: "Host + guest split-screen",
    category: "Interview",
    theme: "studio-dark",
    avatarStyle: "split",
    avatarName: "Maya Reid",
    avatarRole: "Host",
    accent: "#60a5fa",
    suggestedTitle: "In Conversation: [Guest Name]",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "Exclusive",
        headline: "IN CONVERSATION WITH A LEADING VOICE",
        voiceText:
          "Welcome back to the studio. Today we are joined by one of the most influential voices in this space.",
      },
      {
        type: "quote",
        duration: 7,
        quote: {
          text: "The next five years will define the next fifty.",
          author: "Our Guest",
        },
        voiceText:
          "Our guest put it simply: the next five years will define the next fifty.",
      },
      {
        type: "feature-list",
        duration: 8,
        headline: "Three Takeaways",
        features: [
          { icon: "trending-up", text: "Momentum is building fast" },
          { icon: "users", text: "Communities are leading change" },
          { icon: "sparkles", text: "New tools are unlocking progress" },
        ],
        voiceText:
          "Three takeaways from our conversation: momentum is building fast, communities are leading the change, and new tools are unlocking real progress.",
      },
      {
        type: "stat-hero",
        duration: 6,
        headline: "By The Numbers",
        stats: [
          { big: "4x", label: "Growth this year", accent: true },
          { big: "1M+", label: "People impacted" },
        ],
        voiceText:
          "By the numbers, growth is up four times this year, and more than a million people have been impacted.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "Catch the full interview",
        channelName: "Klassiq News",
        voiceText:
          "That was a fantastic conversation. You can catch the full interview on our channel now.",
      },
    ],
  },
  {
    id: "live-report",
    name: "Live Report",
    tagline: "On-location reporter, full-bleed",
    category: "Hard News",
    theme: "warning-red",
    avatarStyle: "corner",
    avatarName: "Sam Okafor",
    avatarRole: "Field Reporter",
    accent: "#f97316",
    suggestedTitle: "Live From [Location]",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "Live",
        headline: "LIVE FROM THE SCENE",
        voiceText:
          "We are live on location where crews have been working through the night.",
      },
      {
        type: "feature-list",
        duration: 8,
        headline: "On The Ground",
        features: [
          { icon: "users", text: "Volunteers arriving since dawn" },
          { icon: "phone", text: "Hotline open for families" },
          { icon: "heart", text: "Community rallying together" },
        ],
        voiceText:
          "On the ground, volunteers have been arriving since dawn, a hotline is open for families, and the community is rallying together.",
      },
      {
        type: "stat-hero",
        duration: 6,
        headline: "Scene Update",
        stats: [
          { big: "200+", label: "Volunteers", accent: true },
          { big: "24h", label: "Operation timeline" },
        ],
        voiceText:
          "More than two hundred volunteers are registered, and the operation is expected to run for at least twenty-four hours.",
      },
      {
        type: "quote",
        duration: 6,
        quote: {
          text: "Everyone here just wants to help however they can.",
          author: "A Volunteer",
        },
        voiceText:
          "One volunteer told us everyone here just wants to help however they can.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "Back to you in the studio",
        channelName: "Klassiq News",
        voiceText:
          "Back to you in the studio. We will keep reporting from the ground as this unfolds.",
      },
    ],
  },
  {
    id: "morning-brief",
    name: "Morning Brief",
    tagline: "Fast 60-second daily rundown",
    category: "Daily",
    theme: "morning-sun",
    avatarStyle: "bottom",
    avatarName: "Nina Alvarez",
    avatarRole: "Morning Anchor",
    accent: "#fbbf24",
    suggestedTitle: "Your Morning Brief: [Date]",
    scenes: [
      {
        type: "hook",
        duration: 4,
        kicker: "Good Morning",
        headline: "THREE STORIES TO START YOUR DAY",
        voiceText:
          "Good morning. Here are three stories you need to start your day.",
      },
      {
        type: "feature-list",
        duration: 8,
        headline: "Story One",
        features: [
          { icon: "trending-up", text: "Markets open higher" },
          { icon: "clock", text: "New rules take effect today" },
          { icon: "globe", text: "Global summit kicks off" },
        ],
        voiceText:
          "First, markets are opening higher this morning, new rules take effect today, and a major global summit kicks off.",
      },
      {
        type: "stat-hero",
        duration: 6,
        headline: "Weather & Commute",
        stats: [
          { big: "72°F", label: "Sunny, light breeze", accent: true },
          { big: "25m", label: "Average commute" },
        ],
        voiceText:
          "Weather looks great, seventy-two degrees and sunny, with an average commute of twenty-five minutes.",
      },
      {
        type: "quote",
        duration: 5,
        quote: {
          text: "It is going to be a busy one — let's get to it.",
          author: "The Briefing",
        },
        voiceText:
          "It is going to be a busy one, so let us get to it.",
      },
      {
        type: "outro",
        duration: 4,
        cta: "See you tomorrow morning",
        channelName: "Klassiq News",
        voiceText:
          "That is your morning brief. See you back here tomorrow.",
      },
    ],
  },
  {
    id: "finance-update",
    name: "Finance Update",
    tagline: "Ticker, charts, market anchor",
    category: "Business",
    theme: "finance-gold",
    avatarStyle: "studio",
    avatarName: "Daniel Cho",
    avatarRole: "Finance Desk",
    accent: "#f59e0b",
    suggestedTitle: "Markets Today: [Sector] Update",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "Markets",
        headline: "WALL STREET CLOSES MIXED",
        voiceText:
          "Wall Street closed mixed today as investors weighed the latest earnings reports.",
      },
      {
        type: "stat-hero",
        duration: 7,
        headline: "The Close",
        stats: [
          { big: "+1.2%", label: "S&P 500", accent: true },
          { big: "-0.4%", label: "Nasdaq" },
        ],
        voiceText:
          "The S&P 500 finished up one-point-two percent, while the Nasdaq slipped zero-point-four.",
      },
      {
        type: "feature-list",
        duration: 8,
        headline: "What Moved",
        features: [
          { icon: "trending-up", text: "Energy sector leads gains" },
          { icon: "database", text: "Tech earnings beat estimates" },
          { icon: "dollar-sign", text: "Bond yields ease" },
        ],
        voiceText:
          "The energy sector led gains, tech earnings beat estimates, and bond yields eased through the session.",
      },
      {
        type: "quote",
        duration: 6,
        quote: {
          text: "Investors are cautiously optimistic heading into next week.",
          author: "Market Strategist",
        },
        voiceText:
          "One strategist said investors are cautiously optimistic heading into next week.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "Full analysis at 6pm",
        channelName: "Klassiq News",
        voiceText:
          "Full analysis coming up at six. Until then, that is your market wrap.",
      },
    ],
  },
  {
    id: "sports-wrap",
    name: "Sports Wrap",
    tagline: "Scores, highlights, arena energy",
    category: "Sports",
    theme: "sports-green",
    avatarStyle: "bottom",
    avatarName: "Trey Williams",
    avatarRole: "Sports Anchor",
    accent: "#4ade80",
    suggestedTitle: "Sports Wrap: [Game Day]",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "Sports",
        headline: "A NIGHT OF THRILLERS",
        voiceText:
          "What a night in sports. Three games, three finishes you will want to see.",
      },
      {
        type: "stat-hero",
        duration: 7,
        headline: "Final Scores",
        stats: [
          { big: "3-2", label: "Hawks over Wolves", accent: true },
          { big: "1-0", label: "City clinches title" },
        ],
        voiceText:
          "The Hawks edged the Wolves three-two, and City clinched the title with a one-nil win.",
      },
      {
        type: "feature-list",
        duration: 7,
        headline: "Top Plays",
        features: [
          { icon: "zap", text: "Game-winning goal in stoppage time" },
          { icon: "star", text: "Rookie posts career night" },
          { icon: "users", text: "Record crowd in attendance" },
        ],
        voiceText:
          "Top plays included a game-winning goal in stoppage time and a rookie career night in front of a record crowd.",
      },
      {
        type: "quote",
        duration: 5,
        quote: {
          text: "We never stopped believing.",
          author: "Head Coach",
        },
        voiceText:
          "The head coach said they never stopped believing.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "Full highlights tonight",
        channelName: "Klassiq News",
        voiceText:
          "Full highlights tonight. For now, that is your sports wrap.",
      },
    ],
  },
  {
    id: "weather-minute",
    name: "Weather Minute",
    tagline: "Forecast cards + friendly anchor",
    category: "Lifestyle",
    theme: "weather-sky",
    avatarStyle: "corner",
    avatarName: "Lena Fischer",
    avatarRole: "Weather Anchor",
    accent: "#38bdf8",
    suggestedTitle: "Weather Minute: [City] Forecast",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "Weather",
        headline: "A WARM DAY AHEAD",
        voiceText:
          "A warm day ahead with sunshine building through the afternoon.",
      },
      {
        type: "stat-hero",
        duration: 7,
        headline: "Today's Forecast",
        stats: [
          { big: "78°F", label: "High", accent: true },
          { big: "58°F", label: "Low" },
        ],
        voiceText:
          "Today's high reaches seventy-eight degrees, with an overnight low near fifty-eight.",
      },
      {
        type: "feature-list",
        duration: 7,
        headline: "Plan Your Day",
        features: [
          { icon: "sun", text: "Best window: 11am - 3pm" },
          { icon: "shield", text: "UV index high — sunscreen" },
          { icon: "cloud", text: "Isolated shower late evening" },
        ],
        voiceText:
          "Plan your day around eleven to three for the best weather, protect your skin from high UV, and watch for an isolated shower late evening.",
      },
      {
        type: "quote",
        duration: 5,
        quote: {
          text: "Enjoy the sunshine while it lasts!",
          author: "The Weather Desk",
        },
        voiceText:
          "The weather desk says enjoy the sunshine while it lasts.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "7-day forecast at 6",
        channelName: "Klassiq News",
        voiceText:
          "The full seven-day forecast is coming up at six. Stay sunny, everyone.",
      },
    ],
  },
  {
    id: "tech-roundup",
    name: "Tech Roundup",
    tagline: "Product launches, futurist vibe",
    category: "Technology",
    theme: "tech-blue",
    avatarStyle: "corner",
    avatarName: "Priya Sharma",
    avatarRole: "Tech Correspondent",
    accent: "#3b82f6",
    suggestedTitle: "Tech Roundup: [This Week's] Biggest Launches",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "Tech",
        headline: "THE FUTURE JUST GOT FASTER",
        voiceText:
          "The future just got faster. Here is everything announced this week.",
      },
      {
        type: "feature-list",
        duration: 8,
        headline: "This Week's Drops",
        features: [
          { icon: "cpu", text: "Next-gen chip doubles speed" },
          { icon: "phone", text: "Flagship phone unveiled" },
          { icon: "sparkles", text: "AI assistant goes live" },
        ],
        voiceText:
          "This week, a next-gen chip doubles speed, a new flagship phone was unveiled, and a major AI assistant went live.",
      },
      {
        type: "stat-hero",
        duration: 6,
        headline: "By The Numbers",
        stats: [
          { big: "2x", label: "Performance gain", accent: true },
          { big: "40+", label: "Devices updated" },
        ],
        voiceText:
          "By the numbers, performance doubled and more than forty devices got updates.",
      },
      {
        type: "quote",
        duration: 6,
        quote: {
          text: "We are just getting started.",
          author: "Company CEO",
        },
        voiceText:
          "The company's CEO said they are just getting started.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "Subscribe for weekly drops",
        channelName: "Klassiq News",
        voiceText:
          "Subscribe for weekly tech drops. See you next week.",
      },
    ],
  },
  {
    id: "health-minute",
    name: "Health Minute",
    tagline: "Wellness tips, calm palette",
    category: "Lifestyle",
    theme: "health-teal",
    avatarStyle: "studio",
    avatarName: "Dr. Amara Ndiaye",
    avatarRole: "Health Expert",
    accent: "#2dd4bf",
    suggestedTitle: "Health Minute: [Topic]",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "Health",
        headline: "SMALL HABITS, BIG IMPACT",
        voiceText:
          "Small habits can make a big impact. Here are three backed by science.",
      },
      {
        type: "feature-list",
        duration: 8,
        headline: "Try These Today",
        features: [
          { icon: "heart", text: "20-minute walk after meals" },
          { icon: "clock", text: "Consistent sleep schedule" },
          { icon: "check", text: "Two liters of water daily" },
        ],
        voiceText:
          "Try these today: a twenty-minute walk after meals, a consistent sleep schedule, and two liters of water daily.",
      },
      {
        type: "stat-hero",
        duration: 6,
        headline: "The Science",
        stats: [
          { big: "30%", label: "Lower risk", accent: true },
          { big: "7h", label: "Recommended sleep" },
        ],
        voiceText:
          "Studies show these habits can lower risk by thirty percent, with seven hours of sleep recommended.",
      },
      {
        type: "quote",
        duration: 5,
        quote: {
          text: "Consistency beats intensity.",
          author: "Health Desk",
        },
        voiceText:
          "As we always say at the health desk, consistency beats intensity.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "More wellness tips daily",
        channelName: "Klassiq News",
        voiceText:
          "More wellness tips every day right here. Take care of yourselves.",
      },
    ],
  },
  {
    id: "opinion-piece",
    name: "Opinion Piece",
    tagline: "Commentary with personality",
    category: "Opinion",
    theme: "opinion-rose",
    avatarStyle: "studio",
    avatarName: "Marcus Bell",
    avatarRole: "Commentator",
    accent: "#fb7185",
    suggestedTitle: "My Take: [Topic]",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "Opinion",
        headline: "LET'S TALK ABOUT IT",
        voiceText:
          "Let's talk about something that has been on my mind all week.",
      },
      {
        type: "quote",
        duration: 7,
        quote: {
          text: "We keep asking the wrong question.",
          author: "My Take",
        },
        voiceText:
          "Here is my take: we keep asking the wrong question.",
      },
      {
        type: "feature-list",
        duration: 8,
        headline: "Three Reasons",
        features: [
          { icon: "alert-triangle", text: "The real issue is being ignored" },
          { icon: "users", text: "It affects everyone" },
          { icon: "trending-up", text: "The moment to act is now" },
        ],
        voiceText:
          "Three reasons: the real issue is being ignored, it affects everyone, and the moment to act is now.",
      },
      {
        type: "stat-hero",
        duration: 6,
        headline: "Context",
        stats: [
          { big: "8/10", label: "Voters say change needed", accent: true },
          { big: "2yrs", label: "Of inaction" },
        ],
        voiceText:
          "Eight in ten voters say change is needed, after two years of inaction.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "Tell me what you think",
        channelName: "Klassiq News",
        voiceText:
          "That is my take. Tell me what you think in the comments.",
      },
    ],
  },
  {
    id: "community-spotlight",
    name: "Community Spotlight",
    tagline: "Local heroes, warm stories",
    category: "Community",
    theme: "community-orange",
    avatarStyle: "bottom",
    avatarName: "Rosa Delgado",
    avatarRole: "Community Reporter",
    accent: "#fb923c",
    suggestedTitle: "Community Spotlight: [Name]",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "Community",
        headline: "MEET A LOCAL HERO",
        voiceText:
          "Every week we spotlight someone making a difference right here at home.",
      },
      {
        type: "quote",
        duration: 7,
        quote: {
          text: "I just wanted to help my neighbors.",
          author: "This Week's Hero",
        },
        voiceText:
          "This week's hero told us they just wanted to help their neighbors.",
      },
      {
        type: "feature-list",
        duration: 8,
        headline: "How They Help",
        features: [
          { icon: "heart", text: "Feeding 100 families weekly" },
          { icon: "users", text: "Organizing volunteers" },
          { icon: "sparkles", text: "Inspiring the whole block" },
        ],
        voiceText:
          "They feed one hundred families weekly, organize volunteers, and inspire the whole block.",
      },
      {
        type: "stat-hero",
        duration: 6,
        headline: "Impact",
        stats: [
          { big: "5,200", label: "Meals served", accent: true },
          { big: "300+", label: "Volunteers recruited" },
        ],
        voiceText:
          "So far, more than five thousand meals served and over three hundred volunteers recruited.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "Know a local hero? Tell us",
        channelName: "Klassiq News",
        voiceText:
          "Know a local hero? Tell us about them. That is this week's spotlight.",
      },
    ],
  },
  {
    id: "top5-countdown",
    name: "Top 5 Countdown",
    tagline: "Listicle countdown format",
    category: "Entertainment",
    theme: "creator-purple",
    avatarStyle: "corner",
    avatarName: "Zoe Park",
    avatarRole: "Countdown Host",
    accent: "#a78bfa",
    suggestedTitle: "Top 5 [Topic] Right Now",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "Countdown",
        headline: "TOP 5 RIGHT NOW",
        voiceText:
          "It is time for our top five countdown. Number five starts now.",
      },
      {
        type: "feature-list",
        duration: 10,
        headline: "5 - 3",
        features: [
          { icon: "star", text: "#5: The comeback story" },
          { icon: "zap", text: "#4: The viral moment" },
          { icon: "trending-up", text: "#3: The breakout hit" },
        ],
        voiceText:
          "Number five, the comeback story. Number four, the viral moment. And number three, the breakout hit everyone is talking about.",
      },
      {
        type: "stat-hero",
        duration: 6,
        headline: "2",
        stats: [
          { big: "2", label: "Runner-up", accent: true },
          { big: "1M+", label: "Shared this week" },
        ],
        voiceText:
          "Coming in at number two, with over a million shares this week.",
      },
      {
        type: "quote",
        duration: 6,
        quote: {
          text: "Number one was obvious from day one.",
          author: "The Countdown",
        },
        voiceText:
          "And number one? It was obvious from day one.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "New countdown every Friday",
        channelName: "Klassiq News",
        voiceText:
          "A new countdown drops every Friday. See you then.",
      },
    ],
  },
  {
    id: "deep-dive",
    name: "Deep Dive",
    tagline: "Long-form analysis, serious tone",
    category: "Hard News",
    theme: "special-ink",
    avatarStyle: "studio",
    avatarName: "Elena Voss",
    avatarRole: "Senior Analyst",
    accent: "#94a3b8",
    suggestedTitle: "Deep Dive: [Topic] Explained",
    scenes: [
      {
        type: "hook",
        duration: 6,
        kicker: "Deep Dive",
        headline: "BEYOND THE HEADLINES",
        voiceText:
          "Behind every headline there is a bigger story. Tonight, we go beyond the headlines.",
      },
      {
        type: "stat-hero",
        duration: 8,
        headline: "The Backdrop",
        stats: [
          { big: "15 yrs", label: "Of history here", accent: true },
          { big: "$2B", label: "At stake" },
        ],
        voiceText:
          "To understand this, you need fifteen years of history and two billion dollars at stake.",
      },
      {
        type: "feature-list",
        duration: 9,
        headline: "Three Forces",
        features: [
          { icon: "database", text: "Data tells a different story" },
          { icon: "users", text: "Who benefits, who pays" },
          { icon: "globe", text: "Global ripple effects" },
        ],
        voiceText:
          "Three forces are at play: the data tells a different story, there is a clear divide between who benefits and who pays, and the ripple effects are global.",
      },
      {
        type: "quote",
        duration: 7,
        quote: {
          text: "This was never going to be simple.",
          author: "Lead Analyst",
        },
        voiceText:
          "One analyst told us this was never going to be simple.",
      },
      {
        type: "outro",
        duration: 6,
        cta: "Part two next week",
        channelName: "Klassiq News",
        voiceText:
          "Part two of our deep dive airs next week. This is a story worth following.",
      },
    ],
  },
  {
    id: "viewer-qa",
    name: "Viewer Q&A",
    tagline: "Reading viewer questions",
    category: "Engagement",
    theme: "creator-purple",
    avatarStyle: "split",
    avatarName: "Jordan Lee",
    avatarRole: "Host",
    accent: "#c084fc",
    suggestedTitle: "You Asked, We Answered",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "You Asked",
        headline: "WE ANSWERED YOUR QUESTIONS",
        voiceText:
          "You asked, we answered. Here are the questions that came up most this week.",
      },
      {
        type: "quote",
        duration: 7,
        quote: {
          text: "How do you stay consistent?",
          author: "Viewer Question",
        },
        voiceText:
          "First up, a viewer asked how we stay consistent.",
      },
      {
        type: "feature-list",
        duration: 9,
        headline: "Our Answers",
        features: [
          { icon: "clock", text: "Start small, show up daily" },
          { icon: "users", text: "Find your community" },
          { icon: "check", text: "Track the wins" },
        ],
        voiceText:
          "Our answer: start small and show up daily, find your community, and track the wins.",
      },
      {
        type: "stat-hero",
        duration: 6,
        headline: "This Week",
        stats: [
          { big: "2,400", label: "Questions received", accent: true },
          { big: "18", label: "Answered on air" },
        ],
        voiceText:
          "This week we received twenty-four hundred questions and answered eighteen on air.",
      },
      {
        type: "outro",
        duration: 5,
        cta: "Drop your question below",
        channelName: "Klassiq News",
        voiceText:
          "Drop your question below and we might answer it next week.",
      },
    ],
  },
  {
    id: "special-report",
    name: "Special Report",
    tagline: "Documentary-style broadcast",
    category: "Hard News",
    theme: "special-ink",
    avatarStyle: "overlay",
    avatarName: "Rafael Costa",
    avatarRole: "Chief Correspondent",
    accent: "#f8fafc",
    suggestedTitle: "Special Report: [Subject]",
    scenes: [
      {
        type: "hook",
        duration: 6,
        kicker: "Special Report",
        headline: "A STORY WORTH TELLING",
        voiceText:
          "This is a special report. A story we have been following for months.",
      },
      {
        type: "quote",
        duration: 8,
        quote: {
          text: "No one believed it could happen here.",
          author: "Eyewitness",
        },
        voiceText:
          "One eyewitness said no one believed it could happen here.",
      },
      {
        type: "stat-hero",
        duration: 8,
        headline: "The Evidence",
        stats: [
          { big: "3 yrs", label: "Of investigation", accent: true },
          { big: "47", label: "Interviews conducted" },
        ],
        voiceText:
          "Three years of investigation and forty-seven interviews brought us to tonight.",
      },
      {
        type: "feature-list",
        duration: 9,
        headline: "What We Found",
        features: [
          { icon: "database", text: "Documents reveal a pattern" },
          { icon: "users", text: "Voices previously ignored" },
          { icon: "alert-triangle", text: "Warnings that went unheard" },
        ],
        voiceText:
          "What we found: documents reveal a pattern, voices previously ignored, and warnings that went unheard.",
      },
      {
        type: "outro",
        duration: 6,
        cta: "Watch the full report",
        channelName: "Klassiq News",
        voiceText:
          "The full report is available now. This is a story that deserves your attention.",
      },
    ],
  },
  {
    id: "closing-remarks",
    name: "Closing Remarks",
    tagline: "Sign-off + thank you format",
    category: "Engagement",
    theme: "news-mono",
    avatarStyle: "studio",
    avatarName: "Chris Morgan",
    avatarRole: "Anchor",
    accent: "#e4e4e7",
    suggestedTitle: "Thank You & See You Soon",
    scenes: [
      {
        type: "hook",
        duration: 5,
        kicker: "From All Of Us",
        headline: "THANK YOU",
        voiceText:
          "Before we go, we want to say thank you.",
      },
      {
        type: "quote",
        duration: 7,
        quote: {
          text: "You make this possible.",
          author: "The Team",
        },
        voiceText:
          "It is simple: you make this possible.",
      },
      {
        type: "stat-hero",
        duration: 6,
        headline: "This Season",
        stats: [
          { big: "1M+", label: "Views", accent: true },
          { big: "120", label: "Stories covered" },
        ],
        voiceText:
          "This season, more than a million views and one hundred twenty stories covered.",
      },
      {
        type: "feature-list",
        duration: 7,
        headline: "Coming Next",
        features: [
          { icon: "sparkles", text: "A brand-new series" },
          { icon: "users", text: "More community stories" },
          { icon: "heart", text: "Your stories" },
        ],
        voiceText:
          "Coming next: a brand-new series, more community stories, and your stories.",
      },
      {
        type: "outro",
        duration: 6,
        cta: "We'll see you very soon",
        channelName: "Klassiq News",
        voiceText:
          "We will see you very soon. Take care of yourselves, and thank you for watching.",
      },
    ],
  },
];

export function getTemplate(id: string): NewsTemplate | undefined {
  return NEWS_TEMPLATES.find((t) => t.id === id);
}

export function makeStoryboardFromTemplate(template: NewsTemplate): Storyboard {
  const rawScenes = template.scenes.map((d): Scene => {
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
    source: { kind: "url" },
    language: "en",
    scenes,
    totalDuration,
    aspectRatio: "9:16",
    fps: 24,
    theme: template.theme,
    templateId: template.id,
    avatarStyle: template.avatarStyle,
    avatar: { name: template.avatarName, role: template.avatarRole },
  };
}