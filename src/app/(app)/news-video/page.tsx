import type { Metadata } from "next";
import { NewsVideoEditor } from "@/components/news-video/news-video-editor";

export const metadata: Metadata = {
  title: "News Video Editor - Broadcast Templates with Talking Avatars",
  description:
    "Pick from 15 broadcast news templates, personalize scenes, add a talking avatar with your own photo, cloned-voice narration, stock visuals, and background music. Renders in your browser.",
};

export default function NewsVideoPage() {
  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          News Video Editor
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Choose one of 15 broadcast templates, then make it yours — edit every scene, upload your
          own avatar photo, pick a cloned voice, add visuals and background music. Everything
          renders right in your browser.
        </p>
      </div>
      <NewsVideoEditor />
    </div>
  );
}