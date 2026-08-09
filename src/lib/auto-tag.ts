interface EmotionRule {
  tag: string;
  keywords: string[];
}

const RULES: EmotionRule[] = [
  {
    tag: "[sarcastic]",
    keywords: ["oh great", "nice job", "of course", "sure", "yeah right", "as if"],
  },
  {
    tag: "[angry]",
    keywords: [
      "hate",
      "angry",
      "mad",
      "furious",
      "outraged",
      "unacceptable",
      "ridiculous",
      "disgusting",
      "unfair",
      "outrage",
      "damn",
    ],
  },
  {
    tag: "[scared]",
    keywords: [
      "scared",
      "afraid",
      "terrified",
      "danger",
      "help me",
      "monster",
      "nightmare",
      "panic",
      "frightened",
    ],
  },
  {
    tag: "[sad]",
    keywords: [
      "sorry",
      "miss",
      "sad",
      "hurt",
      "cry",
      "cried",
      "lost",
      "goodbye",
      "pain",
      "regret",
      "lonely",
      "heartbreak",
      "mourn",
      "farewell",
    ],
  },
  {
    tag: "[excited]",
    keywords: [
      "amazing",
      "incredible",
      "wow",
      "awesome",
      "fantastic",
      "yay",
      "can't wait",
      "cannot wait",
      "omg",
      "thrilled",
      "so cool",
      "celebrating",
      "win",
    ],
  },
  {
    tag: "[surprised]",
    keywords: ["no way", "can't believe", "cannot believe", "seriously", "whoa", "unbelievable", "shocked"],
  },
  {
    tag: "[laugh]",
    keywords: ["haha", "lol", "hilarious", "funny", "laughing", "joke"],
  },
  {
    tag: "[whisper]",
    keywords: ["secret", "quietly", "don't tell", "do not tell", "whisper", "hidden", "between us"],
  },
  {
    tag: "[grateful]",
    keywords: ["thank", "grateful", "appreciate", "blessed", "thankful"],
  },
  {
    tag: "[confident]",
    keywords: ["i will", "i can", "definitely", "promise", "guaranteed", "certainly"],
  },
  {
    tag: "[curious]",
    keywords: ["wonder", "curious", "how does", "why is", "what if"],
  },
];

const TAG_RE = /\[[^\]]*\]/;

function detectEmotion(sentence: string): string | null {
  const lower = sentence.toLowerCase();
  for (const rule of RULES) {
    if (rule.keywords.some((k) => lower.includes(k))) return rule.tag;
  }
  return null;
}

function detectPunctuationEmotion(sentence: string): string | null {
  const trimmed = sentence.trim();
  if (trimmed.endsWith("?") && trimmed.length < 100) return "[curious]";
  if (trimmed.endsWith("…") || trimmed.endsWith("...")) return "[pause]";
  if (trimmed.endsWith("!") && trimmed.length < 100) return "[excited]";
  return null;
}

export interface AutoTagResult {
  text: string;
  inserted: number;
}

export function autoTag(input: string): AutoTagResult {
  let inserted = 0;

  const paragraphs = input.split(/\n{2,}/);
  const taggedParagraphs = paragraphs.map((paragraph, pIndex) => {
    const sentences = paragraph.match(/[^.!?…]+[.!?…]*/g) ?? [paragraph];

    const taggedSentences = sentences.map((sentence) => {
      const s = sentence.trim();
      if (!s || TAG_RE.test(s)) return sentence;

      let tag = detectEmotion(s) ?? detectPunctuationEmotion(s);
      if (tag && pIndex === paragraphs.length - 1 && sentences.length === 1 && s.length > 120) {
        tag = null;
      }
      if (!tag && (s.includes(",") || s.includes(";"))) {
        tag = "[pause]";
      }
      if (!tag) return sentence;

      const leadingWs = sentence.slice(0, sentence.length - s.length);
      inserted += 1;
      return `${leadingWs}${tag} ${s}`;
    });

    let out = taggedSentences.join("");

    if (pIndex < paragraphs.length - 1 && !TAG_RE.test(out.slice(-40))) {
      out = `${out} [long pause]`;
      inserted += 1;
    }

    return out;
  });

  return { text: taggedParagraphs.join("\n\n"), inserted };
}
