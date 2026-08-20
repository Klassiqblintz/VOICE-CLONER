import type { Metadata } from "next";
import { MediaConverter } from "@/components/media-converter/media-converter";
import { WASMErrorBoundary } from "@/components/error-boundary";

export const metadata: Metadata = {
  title: "Media Converter — Video/Audio Trim, Convert, GIF Maker",
  description:
    "Free video and audio conversion in your browser. Trim, extract audio, make GIFs, convert formats. Powered by FFmpeg.wasm. No uploads, no signup.",
};

export default function MediaConverterPage() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Media Converter
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Convert video/audio formats, trim clips, extract audio, and create GIFs — all in your
          browser using FFmpeg.wasm. First run downloads ~30MB; subsequent runs are instant.
        </p>
      </div>
      <WASMErrorBoundary name="FFmpeg">
        <MediaConverter />
      </WASMErrorBoundary>
    </div>
  );
}