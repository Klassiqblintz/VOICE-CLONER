import type { Metadata } from "next";
import { UniversalDownloaderPanel } from "@/components/universal-downloader/UniversalDownloaderPage";

export const metadata: Metadata = {
  title: "Universal Media Downloader — Klassiq-Klones",
};

export default function DownloaderPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          Universal Media Downloader
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Analyze, select quality, and download media from YouTube, Instagram, Facebook, and X (Twitter).
          Files are streamed directly to your device and never stored by Klassiq-Klones.
        </p>
      </div>
      <UniversalDownloaderPanel />
    </main>
  );
}
