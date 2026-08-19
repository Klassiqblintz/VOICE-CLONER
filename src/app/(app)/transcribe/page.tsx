import type { Metadata } from "next";
import { Transcribe } from "@/components/transcribe/transcribe";

export const metadata: Metadata = {
  title: "Transcribe — Speech to Text with Groq Whisper",
  description:
    "Free audio transcription in your browser. Record or upload audio, get timestamped transcripts with SRT/TXT export. Powered by Groq Whisper.",
};

export default function TranscribePage() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Transcribe
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Convert speech to text with timestamped segments. Record from microphone or upload
          audio files. Export as .txt or .srt subtitles. Powered by Groq Whisper (free tier available).
        </p>
      </div>
      <Transcribe />
    </div>
  );
}