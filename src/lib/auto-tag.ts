interface EmotionRule {
  tag: string;
  keywords: string[];
}

const RULES: EmotionRule[] = [
  {
    tag: "[sarcastic]",
    keywords: ["oh great", "nice job", "of course", "yeah right", "as if", "oh sure", "wonderful idea"],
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
      "outrageous",
      "damn",
      "shut up",
      "get out",
      "leave me alone",
      "fed up",
      "furious",
      "rage",
      "fuming",
      "seething",
    ],
  },
  {
    tag: "[scared]",
    keywords: [
      "scared",
      "afraid",
      "terrified",
      "frightened",
      "danger",
      "help me",
      "monster",
      "nightmare",
      "panic",
      "horrified",
      "fear",
      "fright",
    ],
  },
  {
    tag: "[sad]",
    keywords: [
      "sorry",
      "i miss",
      "sad",
      "hurt",
      "cry",
      "cried",
      "crying",
      "lost",
      "goodbye",
      "pain",
      "regret",
      "lonely",
      "heartbreak",
      "mourn",
      "farewell",
      "devastated",
      "grief",
      "tears",
      "heartache",
    ],
  },
  {
    tag: "[worried]",
    keywords: ["worried", "worry", "worries", "concerned", "anxious about"],
  },
  {
    tag: "[nervous]",
    keywords: ["nervous", "butterflies", "shaky", "on edge", "uneasy"],
  },
  {
    tag: "[anxious]",
    keywords: ["anxious", "restless", "overwhelmed", "stressed", "stressing", "doubt myself"],
  },
  {
    tag: "[frustrated]",
    keywords: [
      "frustrated",
      "frustrating",
      "frustration",
      "annoy",
      "annoyed",
      "annoying",
      "irritated",
      "aggravated",
      "exasperated",
      "can't stand",
      "cant stand",
    ],
  },
  {
    tag: "[disappointed]",
    keywords: ["disappointed", "disappointing", "let down", "let me down", "failed me"],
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
      "cant wait",
      "omg",
      "thrilled",
      "so cool",
      "celebrating",
      "win",
      "i won",
      "exciting",
      "finally",
      "best day",
    ],
  },
  {
    tag: "[happy]",
    keywords: [
      "happy",
      "glad",
      "delighted",
      "overjoyed",
      "ecstatic",
      "joy",
      "joyful",
      "blessed",
      "wonderful",
      "great news",
      "smiling",
      "love this",
    ],
  },
  {
    tag: "[surprised]",
    keywords: ["no way", "can't believe", "cannot believe", "seriously", "whoa", "unbelievable", "shocked", "mind blown", "what the", "oh my god", "oh my goodness"],
  },
  {
    tag: "[laugh]",
    keywords: ["haha", "lol", "hilarious", "funny", "laughing", "joke", "rofl", "lolz"],
  },
  {
    tag: "[whisper]",
    keywords: ["secret", "quietly", "don't tell", "do not tell", "whisper", "hidden", "between us", "keep it quiet"],
  },
  {
    tag: "[grateful]",
    keywords: ["thank", "grateful", "appreciate", "blessed", "thankful"],
  },
  {
    tag: "[confident]",
    keywords: [
      "i will do",
      "i will make",
      "i will get",
      "i will win",
      "i will succeed",
      "i will not fail",
      "i can do",
      "i can handle",
      "i know i can",
      "definitely",
      "promise",
      "guaranteed",
      "certainly",
      "i know exactly",
    ],
  },
  {
    tag: "[curious]",
    keywords: ["wonder", "curious", "how does", "why is", "what if", "i wonder", "question is"],
  },
  {
    tag: "[proud]",
    keywords: ["proud", "proudly", "accomplished", "achievement", "so proud"],
  },
  {
    tag: "[hopeful]",
    keywords: ["hopeful", "hoping", "fingers crossed", "keep hoping", "i hope", "looking forward"],
  },
  {
    tag: "[determined]",
    keywords: ["determined", "no matter what", "i refuse", "i wont give up", "not giving up", "i must"],
  },
  {
    tag: "[nostalgic]",
    keywords: ["remember when", "those days", "back then", "good old days", "i remember", "childhood"],
  },
  {
    tag: "[heartbroken]",
    keywords: ["heartbroken", "broken heart", "my heart", "shattered", "i cant go on"],
  },
  {
    tag: "[embarrassed]",
    keywords: ["embarrassed", "embarrassing", "so awkward", "awkward", "cringe", "mortified", "face palm"],
  },
  {
    tag: "[guilty]",
    keywords: ["guilty", "my fault", "i shouldnt have", "i messed up"],
  },
  {
    tag: "[jealous]",
    keywords: ["jealous", "envious", "green with envy"],
  },
  {
    tag: "[empathetic]",
    keywords: ["i understand how you feel", "youre not alone", "i feel for you", "im here for you"],
  },
  {
    tag: "[playful]",
    keywords: ["playful", "just kidding", "only joking", "gotcha", "hehe"],
  },
  {
    tag: "[flirty]",
    keywords: ["cutie", "beautiful", "gorgeous", "handsome", "flirty"],
  },
  {
    tag: "[shy]",
    keywords: ["shy", "too scared to say", "blushing", "embarrassed to say"],
  },
  {
    tag: "[annoyed]",
    keywords: ["annoyed", "bothering me", "getting on my nerves", "not again"],
  },
  {
    tag: "[bored]",
    keywords: ["bored", "boring", "so dull", "nothing to do"],
  },
  {
    tag: "[sleepy]",
    keywords: ["sleepy", "so tired", "exhausted", "drowsy", "yawning", "need sleep", "cant keep my eyes open"],
  },
  {
    tag: "[tired]",
    keywords: ["tired", "worn out", "drained", "burned out", "burnt out", "no energy"],
  },
  {
    tag: "[calm]",
    keywords: ["calm", "relaxed", "peaceful", "take a deep breath", "breathe", "its okay", "its alright", "no worries", "dont worry"],
  },
  {
    tag: "[content]",
    keywords: ["content", "satisfied", "at peace", "just right"],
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