import { recognize, type ImageLike, type Page, type Block, type Paragraph, type Line, type Word, type Bbox } from "tesseract.js";

export interface OcrResult {
  text: string;
  confidence: number;
  words: Array<{ text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }>;
  lines: Array<{ text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }>;
}

export const LANGUAGES = [
  { code: "eng", name: "English" },
  { code: "deu", name: "German" },
  { code: "fra", name: "French" },
  { code: "spa", name: "Spanish" },
  { code: "ita", name: "Italian" },
  { code: "por", name: "Portuguese" },
  { code: "rus", name: "Russian" },
  { code: "chi_sim", name: "Chinese (Simplified)" },
  { code: "chi_tra", name: "Chinese (Traditional)" },
  { code: "jpn", name: "Japanese" },
  { code: "kor", name: "Korean" },
  { code: "ara", name: "Arabic" },
  { code: "hin", name: "Hindi" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

function extractWordsAndLines(page: Page): { words: OcrResult["words"]; lines: OcrResult["lines"] } {
  const words: OcrResult["words"] = [];
  const lines: OcrResult["lines"] = [];

  if (!page.blocks) return { words, lines };

  for (const block of page.blocks) {
    if (!block.paragraphs) continue;
    for (const para of block.paragraphs) {
      if (!para.lines) continue;
      for (const line of para.lines) {
        lines.push({
          text: line.text ?? "",
          confidence: Math.round((line.confidence ?? 0) * 100),
          bbox: {
            x0: line.bbox?.x0 ?? 0,
            y0: line.bbox?.y0 ?? 0,
            x1: line.bbox?.x1 ?? 0,
            y1: line.bbox?.y1 ?? 0,
          },
        });
        if (!line.words) continue;
        for (const word of line.words) {
          words.push({
            text: word.text ?? "",
            confidence: Math.round((word.confidence ?? 0) * 100),
            bbox: {
              x0: word.bbox?.x0 ?? 0,
              y0: word.bbox?.y0 ?? 0,
              x1: word.bbox?.x1 ?? 0,
              y1: word.bbox?.y1 ?? 0,
            },
          });
        }
      }
    }
  }
  return { words, lines };
}

export async function ocrImage(
  source: string | ImageLike,
  langs: LanguageCode | LanguageCode[],
  onProgress?: (progress: number, status: string) => void
): Promise<OcrResult> {
  const langStr = Array.isArray(langs) ? langs.join("+") : langs;
  const result = await recognize(source, langStr, {
    logger: (m) => {
      if (m.status === "recognizing text" && onProgress) {
        onProgress(Math.round(m.progress * 100), m.status);
      }
    },
  });
  const page = result.data as Page;
  const { words, lines } = extractWordsAndLines(page);
  return {
    text: page.text ?? "",
    confidence: Math.round((page.confidence ?? 0) * 100),
    words,
    lines,
  };
}

export function downloadText(text: string, filename: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}