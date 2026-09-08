"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { UploadZone } from "@/components/upload-zone";
import { toast } from "@/store/toast";
import { UploadCloud, Loader2, Clock, AlertCircle, Sparkles } from "lucide-react";
import type { UploadedSample } from "@/lib/client-storage";

interface ProCloneFormProps {
  onCloned?: () => void;
}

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
  { code: "hu", label: "Hungarian" },
  { code: "ro", label: "Romanian" },
  { code: "bg", label: "Bulgarian" },
  { code: "hr", label: "Croatian" },
  { code: "sk", label: "Slovak" },
];

export function ProCloneForm({ onCloned }: ProCloneFormProps) {
  const [sample, setSample] = useState<UploadedSample | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState("en");
  const [cloning, setCloning] = useState(false);
  const [polling, setPolling] = useState(false);
  const [jobStatus, setJobStatus] = useState<"idle" | "polling" | "completed" | "failed">("idle");
  const [progress, setProgress] = useState(0);

  function handleAudioReady(upload: UploadedSample | null) {
    setSample(upload);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sample) {
      toast("Upload a sample first (5-30 minutes for pro cloning)", "error");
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
          type: "professional",
        }),
        signal: AbortSignal.timeout(180_000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error ?? "Professional cloning failed to start", "error");
        setCloning(false);
        return;
      }

      if (json.proCloningJobId) {
        // Start polling for completion
        setJobStatus("polling");
        pollForCompletion(json.proCloningJobId, json.id);
      } else {
        toast("Professional cloning submitted — check back in 5-30 minutes", "info");
      }
    } catch {
      toast("Network error while starting pro clone", "error");
    } finally {
      setCloning(false);
    }
  }

  async function pollForCompletion(jobId: string, voiceId: string) {
    setPolling(true);
    setProgress(0);

    const maxPolls = 180; // 30 minutes max (10 second intervals)
    let polls = 0;

    const poll = async () => {
      if (polls >= maxPolls) {
        setPolling(false);
        toast("Polling timeout — check status manually", "error");
        return;
      }

      try {
        const res = await fetch(`/api/inworld/clone/pro/${jobId}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error ?? "Poll failed");

        if (json.status === "completed") {
          toast(`Professional clone "${json.title}" ready!`, "success");
          setJobStatus("completed");
          setPolling(false);
          onCloned?.();
          return;
        }
        if (json.status === "failed") {
          setJobStatus("failed");
          setPolling(false);
          toast("Professional cloning failed", "error");
          return;
        }

        polls++;
        setProgress(Math.min(95, (polls / maxPolls) * 100));
        setTimeout(poll, 10000);
      } catch {
        polls++;
        setTimeout(poll, 10000);
      }
    };

    poll();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-5">
        <div className="rounded-2xl border border-foreground bg-background p-4 text-sm text-muted-foreground">
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
            Professional cloning uses <span className="font-medium text-foreground">5-30 minutes</span> of audio for maximum fidelity.
            Your voice will be fine-tuned and ready in 5-30 minutes.
          </div>
        </div>

        <div className="space-y-5">
          <div className="space-y-5">
            <UploadZone onAudioReady={handleAudioReady} />
          </div>

          <div className="glass-card rounded-2xl p-5">
            <h3 className="mb-4 flex items-center gap-2 font-medium">
              <UploadCloud className="h-4 w-4 text-muted-foreground" /> Voice Details
            </h3>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="pro-title">Voice Name</Label>
                <Input
                  id="pro-title"
                  placeholder="e.g. My Professional Narrator"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                  disabled={cloning}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pro-desc">Description (optional)</Label>
                <Input
                  id="pro-desc"
                  placeholder="e.g. Professional narrator for audiobooks"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={200}
                  disabled={cloning}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pro-lang">Sample Language</Label>
                <Select id="pro-lang" value={language} onChange={(e) => setLanguage(e.target.value)} disabled={cloning}>
                  {supportedLanguages.map((l) => (
                    <option key={l.code} value={l.code}>{l.label}</option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
        </div>

        {jobStatus === "polling" && (
          <div className="glass-card rounded-2xl border-amber-500/30 bg-amber-500/5 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin text-amber-500" />
                <div>
                  <p className="font-medium">Professional Cloning in Progress</p>
                  <p className="text-sm text-muted-foreground">This typically takes 5-30 minutes</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-lg font-mono font-bold text-amber-600">{Math.round(progress)}%</p>
                <p className="text-xs text-muted-foreground">Estimated completion</p>
              </div>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-amber-500 transition-all duration-1000"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              {progress < 100 ? "This may take 5-30 minutes. You can close this page and check back later." : "Finalizing…"}
            </p>
            <p className="mt-2 flex items-center justify-center gap-1 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" /> Checking every 10 seconds
            </p>
          </div>
        )}

        {jobStatus === "completed" && (
          <div className="rounded-2xl border border-emerald-600/30 bg-emerald-500/10 p-4 text-center text-sm font-medium text-emerald-700">
            Professional clone complete — find it in the list below.
          </div>
        )}

        {jobStatus === "failed" && (
          <div className="flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
            <AlertCircle className="h-4 w-4" /> Professional cloning failed. Please try another sample.
          </div>
        )}

        <Button type="submit" disabled={cloning || polling} loading={cloning} className="w-full">
          {cloning ? "Starting Clone…" : polling ? "Polling for Completion…" : "Start Professional Clone"}
        </Button>
      </div>
    </form>
  );
}