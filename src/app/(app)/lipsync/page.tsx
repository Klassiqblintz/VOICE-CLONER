import type { Metadata } from "next";
import { LipsyncStudio } from "@/components/lipsync/lipsync-studio";

export const metadata: Metadata = {
  title: "Lip Sync — Talking Avatars & Video Lip Sync",
  description:
    "Turn any photo into a talking avatar or lip-sync any video. Powered by DreamFace AI. Use your cloned voices or upload audio — all in the browser.",
};

export default function LipsyncPage() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Lip Sync Studio
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Photo + audio → talking avatar, or video + audio → perfect lip sync. Use your cloned
          voices, upload audio, or type any text. Powered by DreamFace · 50 free credits.
        </p>
      </div>
      <LipsyncStudio />
    </div>
  );
}
