import type { Metadata } from "next";
import { ImageToText } from "@/components/image-to-text/image-to-text";
import { WASMErrorBoundary } from "@/components/error-boundary";

export const metadata: Metadata = {
  title: "Image to Text (OCR) — Extract Text from Images Online",
  description:
    "Free OCR in your browser. Upload images and extract text in 12+ languages. Powered by Tesseract.js. No uploads, no signup.",
};

export default function ImageToTextPage() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Image to Text
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Extract text from images using OCR. Supports English, German, French, Spanish,
          Chinese, Japanese, Korean, Arabic, Hindi and more. Runs entirely in your browser.
        </p>
      </div>
      <WASMErrorBoundary name="OCR Engine">
        <ImageToText />
      </WASMErrorBoundary>
    </div>
  );
}