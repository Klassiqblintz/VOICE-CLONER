import type { Metadata } from "next";
import { NewsVideoEditor } from "@/components/news-video/news-video-editor";

export const metadata: Metadata = {
  title: "News Video Generator - Create AI News Videos Online",
  description:
    "Turn any news article or RSS feed into a 60-second vertical video with AI narration, stock visuals, captions, and background music. Runs entirely in your browser.",
};

export default function NewsVideoPage() {
  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          News Video Generator
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Paste an article, RSS feed, or text and generate a ~60 second vertical news video with
          AI scriptwriting, cloned-voice narration, stock visuals, captions, and background music.
          Everything renders in your browser.
        </p>
      </div>
      <NewsVideoEditor />
    </div>
  );
}