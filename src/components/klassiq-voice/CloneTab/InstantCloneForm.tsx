"use client";

import { useState } from "react";
import { AudioRecorder } from "@/components/audio-recorder";
import { UploadZone } from "@/components/upload-zone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { toast } from "@/store/toast";
import { Sparkles, Shield, Loader2 } from "lucide-react";
import type { UploadedSample } from "@/lib/client-storage";

const CLONE_MIN_SECONDS = 5;
const CLONE_MAX_SECONDS = 15;

const supportedLanguages = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pt", label: "Portuguese" },
  { code: "zh", label: "Chinese" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "hi", label: "Hindi" },
  { code: "ar", label: "Arabic" },
  { code: "ru", label: "Russian" },
  { code: "tr", label: "Turkish" },
  { code: "vi", label: "Vietnamese" },
  { code: "th", label: "Thai" },
  { code: "pl", label: "Polish" },
  { code: "nl", label: "Dutch" },
  { code: "id", label: "Indonesian" },
  { code: "ms", label: "Malay" },
  { code: "tl", label: "Tagalog" },
  { code: "sv", label: "Swedish" },
  { code: "no", label: "Norwegian" },
  { code: "da", label: "Danish" },
  { code: "fi", label: "Finnish" },
  { code: "he", label: "Hebrew" },
  { code: "cs", label: "Czech" },
  { code: "sk", label: "Slovak" },
  { code: "hu", label: "Hungarian" },
  { code: "ro", label: "Romanian" },
  { code: "bg", label: "Bulgarian" },
  { code: "hr", label: "Croatian" },
  { code: "sl", label: "Slovenian" },
  { code: "et", label: "Estonian" },
  { code: "lv", label: "Latvian" },
  { code: "lt", label: "Lithuanian" },
  { code: "el", label: "Greek" },
  { code: "uk", label: "Ukrainian" },
  { code: "ka", label: "Georgian" },
  { code: "hy", label: "Armenian" },
  { code: "bn", label: "Bengali" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "gu", label: "Gujarati" },
  { code: "kn", label: "Kannada" },
  { code: "ml", label: "Malayalam" },
  { code: "mr", label: "Marathi" },
  { code: "ur", label: "Urdu" },
  { code: "fa", label: "Persian" },
  { code: "sw", label: "Swahili" },
  { code: "am", label: "Amharic" },
  { code: "yo", label: "Yoruba" },
  { code: "ig", label: "Igbo" },
  { code: "ha", label: "Hausa" },
  { code: "zu", label: "Zulu" },
  { code: "xh", label: "Xhosa" },
  { code: "af", label: "Afrikaans" },
  { code: "sq", label: "Albanian" },
  { code: "eu", label: "Basque" },
  { code: "ca", label: "Catalan" },
  { code: "gl", label: "Galician" },
  { code: "is", label: "Icelandic" },
  { code: "ga", label: "Irish" },
  { code: "mt", label: "Maltese" },
  { code: "cy", label: "Welsh" },
];

export function InstantCloneForm({ onCloned }: { onCloned?: () => void }) {
  const [sample, setSample] = useState<UploadedSample | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState("en");
  const [enhance, setEnhance] = useState(false);
  const [cloning, setCloning] = useState(false);

  function handleAudioReady(upload: UploadedSample | null) {
    setSample(upload);
  }

  async function createClone() {
    if (!sample) {
      toast("Add an audio sample first — record 5–15s or upload one", "error");
      return;
    }
    if (!title.trim()) {
      toast("Give your voice a title", "error");
      return;
    }
    setCloning(true);
    try {
      const res = await fetch("/api/inworld/clone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          language,
          samplePath: sample.samplePath,
        }),
        signal: AbortSignal.timeout(180_000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error ?? "Voice cloning failed", "error");
        return;
      }
      toast(`Voice "${json.title}" created — ready to use`, "success");
      setSample(null);
      setTitle("");
      setDescription("");
      setEnhance(false);
      onCloned?.();
    } catch {
      toast("Network error while cloning", "error");
    } finally {
      setCloning(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-foreground bg-background p-4 text-sm text-muted-foreground">
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
          Instant cloning uses a <span className="font-medium text-foreground">{CLONE_MIN_SECONDS}–{CLONE_MAX_SECONDS} second</span> sample and is ready within seconds.
        </div>
      </div>

      {!sample ? (
        <>
          <AudioRecorder onAudioReady={handleAudioReady} />
          <UploadZone onAudioReady={handleAudioReady} />
        </>
      ) : (
        <div className="glass-card rounded-2xl p-5 space-y-3">
          <p className="text-sm font-medium">{sample.fileName}</p>
          <p className="text-xs text-muted-foreground">{(sample.size / 1024 / 1024).toFixed(1)} MB</p>
          <Button variant="outline" size="sm" disabled={cloning} onClick={() => setSample(null)}>
            Choose another sample
          </Button>
        </div>
      )}

      <div className="glass-card rounded-2xl p-5">
        <h3 className="mb-4 font-medium">Voice Details</h3>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="icv-title">Voice Name</Label>
            <Input
              id="icv-title"
              placeholder="e.g. My Narration Voice"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              disabled={cloning}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="icv-desc">Description (optional)</Label>
            <Input
              id="icv-desc"
              placeholder="e.g. Warm and friendly narrator"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={200}
              disabled={cloning}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="icv-lang">Sample Language</Label>
            <Select id="icv-lang" value={language} onChange={(e) => setLanguage(e.target.value)} disabled={cloning}>
              {supportedLanguages.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </Select>
            <p className="text-xs text-muted-foreground">
              Used to tag the reference clip. TTS can still switch to any supported language.
            </p>
          </div>
          <div className="space-y-2">
            <Label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={enhance}
                onChange={(e) => setEnhance(e.target.checked)}
                disabled={cloning}
                className="h-4 w-4 rounded border-border text-cyan-600 focus:ring-2 focus:ring-cyan-500"
              />
              <span className="flex items-center gap-2 text-sm font-medium">
                <Shield className="h-4 w-4 text-muted-foreground" />
                Reduce background noise (AI enhancement)
              </span>
            </Label>
            <p className="ml-6 text-xs text-muted-foreground">
              Uses Inworld&apos;s AI enhancement to reduce background noise. May slightly reduce similarity to source.
            </p>
          </div>
          <Button onClick={createClone} disabled={cloning || !sample} loading={cloning} className="w-full">
            {cloning ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Cloning…</>
            ) : (
              "Clone Voice"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}