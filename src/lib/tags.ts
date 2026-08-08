export interface EmotionTag {
  tag: string;
  label: string;
}

export const EMOTION_TAGS: EmotionTag[] = [
  { tag: "[whisper]", label: "Whisper" },
  { tag: "[excited]", label: "Excited" },
  { tag: "[angry]", label: "Angry" },
  { tag: "[sad]", label: "Sad" },
  { tag: "[gasp]", label: "Gasp" },
  { tag: "[laugh]", label: "Laugh" },
  { tag: "[pause]", label: "Pause" },
  { tag: "[clear throat]", label: "Clear throat" },
];

export function stripTags(input: string): string {
  return input.replace(/\[[^\]]*\]/g, "").replace(/[ \t]+/g, " ").trim();
}