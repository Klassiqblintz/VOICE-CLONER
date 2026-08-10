export interface EmotionTag {
  tag: string;
  label: string;
}

export interface TagCategory {
  name: string;
  tags: EmotionTag[];
}

export const TAG_CATEGORIES: TagCategory[] = [
  {
    name: "Emotions",
    tags: [
      { tag: "[happy]", label: "Happy" },
      { tag: "[sad]", label: "Sad" },
      { tag: "[angry]", label: "Angry" },
      { tag: "[excited]", label: "Excited" },
      { tag: "[surprised]", label: "Surprised" },
      { tag: "[scared]", label: "Scared" },
      { tag: "[worried]", label: "Worried" },
      { tag: "[nervous]", label: "Nervous" },
      { tag: "[confident]", label: "Confident" },
      { tag: "[calm]", label: "Calm" },
      { tag: "[grateful]", label: "Grateful" },
      { tag: "[curious]", label: "Curious" },
      { tag: "[sarcastic]", label: "Sarcastic" },
      { tag: "[determined]", label: "Determined" },
      { tag: "[hopeful]", label: "Hopeful" },
      { tag: "[nostalgic]", label: "Nostalgic" },
      { tag: "[empathetic]", label: "Empathetic" },
      { tag: "[proud]", label: "Proud" },
      { tag: "[embarrassed]", label: "Embarrassed" },
      { tag: "[disappointed]", label: "Disappointed" },
      { tag: "[frustrated]", label: "Frustrated" },
      { tag: "[bored]", label: "Bored" },
      { tag: "[sleepy]", label: "Sleepy" },
      { tag: "[drowsy]", label: "Drowsy" },
      { tag: "[tired]", label: "Tired" },
      { tag: "[lonely]", label: "Lonely" },
      { tag: "[heartbroken]", label: "Heartbroken" },
      { tag: "[playful]", label: "Playful" },
      { tag: "[flirty]", label: "Flirty" },
      { tag: "[shy]", label: "Shy" },
      { tag: "[annoyed]", label: "Annoyed" },
      { tag: "[smug]", label: "Smug" },
      { tag: "[guilty]", label: "Guilty" },
      { tag: "[jealous]", label: "Jealous" },
      { tag: "[anxious]", label: "Anxious" },
      { tag: "[serene]", label: "Serene" },
      { tag: "[content]", label: "Content" },
    ],
  },
  {
    name: "Delivery",
    tags: [
      { tag: "[whisper]", label: "Whisper" },
      { tag: "[whispering softly]", label: "Soft whisper" },
      { tag: "[soft tone]", label: "Soft tone" },
      { tag: "[shouting]", label: "Shouting" },
      { tag: "[screaming]", label: "Screaming" },
      { tag: "[emphasis]", label: "Emphasis" },
      { tag: "[singing]", label: "Singing" },
      { tag: "[yawning]", label: "Yawning" },
      { tag: "[mumbling]", label: "Mumbling" },
      { tag: "[slurring]", label: "Slurred" },
      { tag: "[monotone]", label: "Monotone" },
      { tag: "[breathy]", label: "Breathy" },
      { tag: "[husky]", label: "Husky" },
      { tag: "[raspy]", label: "Raspy" },
      { tag: "[stuttering]", label: "Stuttering" },
    ],
  },
  {
    name: "Effects",
    tags: [
      { tag: "[laugh]", label: "Laugh" },
      { tag: "[chuckle]", label: "Chuckle" },
      { tag: "[gasp]", label: "Gasp" },
      { tag: "[sigh]", label: "Sigh" },
      { tag: "[crying]", label: "Crying" },
      { tag: "[groan]", label: "Groan" },
      { tag: "[inhale]", label: "Inhale" },
      { tag: "[exhale]", label: "Exhale" },
      { tag: "[clear throat]", label: "Clear throat" },
      { tag: "[sob]", label: "Sob" },
      { tag: "[sobbing]", label: "Sobbing" },
      { tag: "[sniffle]", label: "Sniffle" },
      { tag: "[whimper]", label: "Whimper" },
      { tag: "[wail]", label: "Wail" },
      { tag: "[cough]", label: "Cough" },
      { tag: "[hiccup]", label: "Hiccup" },
    ],
  },
  {
    name: "Pauses",
    tags: [
      { tag: "[pause]", label: "Short pause" },
      { tag: "[long pause]", label: "Long pause" },
    ],
  },
];

export const EMOTION_TAGS: EmotionTag[] = TAG_CATEGORIES.flatMap((c) => c.tags);

export const TAG_CATEGORY_COLORS: Record<string, string> = {
  Emotions: "hover:border-violet-500/50 hover:bg-violet-500/10 hover:text-violet-300",
  Delivery: "hover:border-amber-500/50 hover:bg-amber-500/10 hover:text-amber-300",
  Effects: "hover:border-pink-500/50 hover:bg-pink-500/10 hover:text-pink-300",
  Pauses: "hover:border-zinc-400/50 hover:bg-zinc-500/10 hover:text-zinc-200",
};

export function stripTags(input: string): string {
  return input.replace(/\[[^\]]*\]/g, "").replace(/[ \t]+/g, " ").trim();
}
