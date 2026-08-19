import type { Metadata } from "next";
import { ImageCompressor } from "@/components/image-compressor/image-compressor";

export const metadata: Metadata = {
  title: "Image Compressor — Shrink & Resize Images Online",
  description:
    "Compress, resize and convert JPG, PNG and WebP images in your browser. Batch processing with no uploads and no signup.",
};

export default function CompressorPage() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Image Compressor
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Shrink file sizes, resize and convert JPG, PNG and WebP images — batch them all at
          once. Everything runs in your browser; nothing is uploaded.
        </p>
      </div>
      <ImageCompressor />
    </div>
  );
}