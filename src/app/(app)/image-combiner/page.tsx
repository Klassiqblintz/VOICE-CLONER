import type { Metadata } from "next";
import { ImageCombiner } from "@/components/image-combiner/image-combiner";

export const metadata: Metadata = {
  title: "Image Combiner — Merge & Combine Images Online",
  description:
    "Combine, merge and stitch images into one picture in your browser. Horizontal, vertical and grid layouts, with no uploads and no signup.",
};

export default function ImageCombinerPage() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Image Combiner
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Merge photos, screenshots and pictures into one image — side by side, stacked, or in a
          grid. Everything stays in your browser; nothing is uploaded.
        </p>
      </div>
      <ImageCombiner />
    </div>
  );
}