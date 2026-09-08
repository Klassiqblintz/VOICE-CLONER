"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { toast } from "@/store/toast";
import { useInworldModels } from "@/hooks/use-inworld";
import { Mic2, Sparkles, Loader2, Play } from "lucide-react";

export function KikiDesignTab() {
  const { STABILITY_MODES } = useInworldModels();
  const [prompt, setPrompt] = useState("");
  const [stabilityMode, setStabilityMode] = useState<"EXPRESSIVE" | "BALANCED" | "STABLE">("BALANCED");
  const [designing, setDesigning] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<string[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState("en");
  const [accent, setAccent] = useState("");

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
        body: JSON.stringify({ prompt: prompt.trim(), stabilityMode }),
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

        if (json.status === "completed" && json.candidates) {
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
      setCandidates([]);
      setJobId(null);
      setTitle("");
      setPrompt("");
    } catch {
      toast("Network error while saving voice", "error");
    }
  }

  async function previewCandidate(candidateId: string) {
    toast("Preview feature coming soon", "info");
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-foreground bg-background p-4 text-sm text-muted-foreground">
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
          Describe the voice you want in natural language — age, accent, tone, energy, style.
          Inworld will generate 3-5 candidates for you to choose from.
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="design-title">Voice Name</Label>
            <Input
              id="design-title"
              placeholder="e.g. Warm Storyteller"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              disabled={designing || polling}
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

          <div className="space-y-2">
            <Label htmlFor="design-stability">Stability Mode</Label>
            <Select id="design-stability" value={stabilityMode} onChange={(e) => setStabilityMode(e.target.value as any)} disabled={designing || polling}>
              {STABILITY_MODES.map((m) => (
                <option key={m.id} value={m.id}>{m.name} — {m.description}</option>
              ))}
            </Select>
          </div>
        </div>

        <Button type="submit" disabled={designing || polling} loading={designing} className="w-full">
          {designing ? "Designing…" : polling ? "Generating Candidates…" : "Generate Voice Candidates"}
        </Button>
      </form>

      {jobId && candidates.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-medium">Generated Candidates — Preview & Select</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {candidates.map((candidateId, index) => (
              <div key={candidateId} className={`glass-card rounded-xl p-4 ${selectedCandidate === candidateId ? "ring-2 ring-cyan-500" : ""}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-medium">Candidate {index + 1}</span>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => previewCandidate(candidateId)}
                      disabled={polling}
                      aria-label="Preview"
                    >
                      <Play className="h-4 w-4" />
                    </Button>
                    <Button
                      variant={selectedCandidate === candidateId ? "default" : "outline"}
                      size="icon"
                      onClick={() => setSelectedCandidate(candidateId)}
                      disabled={polling}
                    >
                      <Mic2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mb-3">Click to select this candidate</p>
              </div>
            ))}
          </div>

          {selectedCandidate && !polling && (
            <div className="glass-card rounded-xl p-4 border-cyan-500/30 bg-cyan-500/5">
              <div className="space-y-3">
                <p className="text-sm font-medium">Selected: Candidate {candidates.indexOf(selectedCandidate) + 1}</p>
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
        </div>
      )}
    </div>
  );
}