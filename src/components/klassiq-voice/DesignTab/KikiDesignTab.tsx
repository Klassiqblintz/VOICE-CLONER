"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/store/toast";
import { Mic2, Sparkles, Play, Pause, Wand2 } from "lucide-react";

interface DesignCandidate {
  voiceId: string;
  previewText?: string;
  previewAudio?: string;
}

function audioUrlFromBase64(base64: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const type = binary.startsWith("RIFF") ? "audio/wav" : "audio/mp3";
  return URL.createObjectURL(new Blob([bytes], { type }));
}

export function KikiDesignTab() {
  const [prompt, setPrompt] = useState("");
  const [designing, setDesigning] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<DesignCandidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const [title, setTitle] = useState("");
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const previewElRef = useRef<HTMLAudioElement | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) {
      toast("Describe the voice you want to create", "error");
      return;
    }
    if (!title.trim()) {
      toast("Give your voice a name", "error");
      return;
    }

    setDesigning(true);
    try {
      const res = await fetch("/api/inworld/design", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error ?? "Voice design failed to start", "error");
        return;
      }

      setJobId(json.jobId);
      setCandidates(json.candidates || []);
      setDesigning(false);
      pollForCompletion(json.jobId);
    } catch {
      toast("Network error while starting voice design", "error");
      setDesigning(false);
    }
  }

  async function pollForCompletion(jobId: string) {
    setPolling(true);
    const maxPolls = 60;
    let polls = 0;

    const poll = async () => {
      if (polls >= maxPolls) {
        setPolling(false);
        toast("Design timeout — check status manually", "error");
        return;
      }

      try {
        const res = await fetch(`/api/inworld/design/${jobId}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error ?? "Poll failed");

        if (json.status === "completed" && json.candidates?.length > 0) {
          setCandidates(json.candidates);
          setPolling(false);
          toast("Voice design complete — preview candidates below", "success");
          return;
        }
        if (json.status === "failed") {
          setPolling(false);
          toast("Voice design failed", "error");
          return;
        }

        polls++;
        setTimeout(poll, 5000);
      } catch {
        polls++;
        setTimeout(poll, 5000);
      }
    };

    poll();
  }

  async function saveCandidate(candidateId: string) {
    if (!title.trim()) {
      toast("Enter a name for this voice", "error");
      return;
    }

    try {
      const res = await fetch(`/api/inworld/design/${jobId}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId, title: title.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error ?? "Failed to save voice", "error");
        return;
      }

      toast(`Voice "${json.title}" saved to your library!`, "success");
      stopPreview();
      setCandidates([]);
      setJobId(null);
      setSelectedCandidate(null);
      setTitle("");
      setPrompt("");
    } catch {
      toast("Network error while saving voice", "error");
    }
  }

  function stopPreview() {
    const el = previewElRef.current;
    previewElRef.current = null;
    setPreviewingId(null);
    if (el) {
      el.pause();
      URL.revokeObjectURL(el.src);
    }
  }

  function togglePreview(candidate: DesignCandidate) {
    if (previewingId === candidate.voiceId) {
      stopPreview();
      return;
    }
    stopPreview();

    if (!candidate.previewAudio) {
      toast("No preview audio available for this candidate", "info");
      return;
    }

    try {
      const url = audioUrlFromBase64(candidate.previewAudio);
      const audio = new Audio(url);
      previewElRef.current = audio;
      setPreviewingId(candidate.voiceId);
      audio.onended = () => stopPreview();
      audio.onerror = () => stopPreview();
      audio.play().catch(() => {
        stopPreview();
        toast("Could not play preview", "error");
      });
    } catch {
      toast("Could not decode preview audio", "error");
    }
  }

  const selectedIndex = selectedCandidate ? candidates.findIndex((c) => c.voiceId === selectedCandidate) : -1;

  return (
    <div className="space-y-6">
      {/* Intro card */}
      <div className="rounded-2xl border border-foreground/20 bg-background/50 p-4 text-sm text-muted-foreground">
        <div className="flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-600/20">
            <Wand2 className="h-4 w-4 text-violet-400" />
          </div>
          <div>
            <p className="font-medium text-foreground">Create voices from text</p>
            <p className="mt-0.5">
              Describe the voice you want in natural language — age, accent, tone, energy, style.
              Inworld will generate preview candidates for you to choose from.
            </p>
          </div>
        </div>
      </div>

      {/* Design form */}
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="design-title">Voice Name</Label>
            <Input
              id="design-title"
              placeholder="e.g. Warm Storyteller"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              disabled={designing || polling}
              className="w-full"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="design-prompt">Voice Description</Label>
            <textarea
              id="design-prompt"
              rows={4}
              placeholder="e.g. A warm, middle-aged British woman with a gentle storytelling tone. Slight rasp in her voice, speaks with measured pacing and natural pauses. Warmth and authority."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={1000}
              disabled={designing || polling}
              className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <p className="text-xs text-muted-foreground">{prompt.length}/1000 characters</p>
          </div>
        </div>

        <Button type="submit" disabled={designing || polling} loading={designing} className="w-full">
          {designing ? "Designing…" : polling ? "Generating Candidates…" : "Generate Voice Candidates"}
        </Button>
      </form>

      {/* Generated candidates */}
      {jobId && candidates.length > 0 && (
        <div className="space-y-5">
          <h3 className="text-sm font-semibold">Generated Candidates — Preview & Select</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {candidates.map((c, index) => (
              <div
                key={c.voiceId}
                className={`rounded-xl border border-border bg-background/50 p-4 transition-colors ${
                  selectedCandidate === c.voiceId ? "ring-2 ring-violet-500" : ""
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-medium">Candidate {index + 1}</span>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => togglePreview(c)}
                      aria-label="Preview"
                    >
                      {previewingId === c.voiceId ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </Button>
                    <Button
                      variant={selectedCandidate === c.voiceId ? "default" : "outline"}
                      size="icon"
                      onClick={() => setSelectedCandidate(c.voiceId)}
                      disabled={polling}
                    >
                      <Mic2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {c.previewText && <p className="text-xs text-muted-foreground mb-3 line-clamp-3">{c.previewText}</p>}
                <p className="text-xs text-muted-foreground mb-3">Click to select this candidate</p>
              </div>
            ))}
          </div>

          {/* Save selected candidate */}
          {selectedCandidate && !polling && (
            <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-4">
              <div className="space-y-3">
                <p className="text-sm font-medium">Selected: Candidate {selectedIndex + 1}</p>
                <div className="space-y-2">
                  <Label htmlFor="save-title">Voice Name (required)</Label>
                  <Input
                    id="save-title"
                    placeholder="e.g. My British Storyteller"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={80}
                  />
                  <Button onClick={() => saveCandidate(selectedCandidate)} className="w-full">
                    <Sparkles className="h-4 w-4 mr-2" /> Save to My Voices
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Polling state */}
          {polling && (
            <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-4 text-center">
              <p className="text-sm font-medium">Generating candidates…</p>
              <p className="text-sm text-muted-foreground mt-1">This may take 5-30 seconds. Checking every 5 seconds.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
