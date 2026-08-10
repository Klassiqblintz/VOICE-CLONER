"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import {
  Clapperboard,
  Loader2,
  Upload,
  X,
  FileVideo,
  Trash2,
  Download,
  CheckCircle2,
  AlertTriangle,
  History,
} from "lucide-react";
import { useVoices } from "@/hooks/use-voices";
import { useLipsyncs, type LipsyncVideo } from "@/hooks/use-lipsync";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/store/toast";
import { cn, formatDateTime } from "@/lib/utils";

const MAX_VIDEO_MB = 25;
const ALLOWED_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska"];
const POLL_MS = 5000;

function StatusBadge({ status }: { status: string }) {
  if (status === "done") return <Badge variant="success">Ready</Badge>;
  if (status === "error") return <Badge variant="destructive">Failed</Badge>;
  return <Badge variant="warning">Processing</Badge>;
}

export function LipsyncClient() {
  const { data: voices, isLoading: voicesLoading } = useVoices();
  const lipsyncs = useLipsyncs();
  const inputRef = useRef<HTMLInputElement>(null);

  const [video, setVideo] = useState<{ file: File; path: string | null } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [voiceId, setVoiceId] = useState("");
  const [text, setText] = useState("Hello! This video is synced with my cloned voice.");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pollState, setPollState] = useState<{ status: string; error?: string | null } | null>(null);

  const readyVoices = (voices ?? []).filter(
    (v) => v.state === "trained" || v.state === "ready"
  );

  useEffect(() => {
    if (voices && !voiceId && readyVoices.length > 0) {
      setVoiceId(readyVoices[0].id);
    }
  }, [voices, voiceId, readyVoices.length]);

  async function handleVideoSelected(file: File) {
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast("Use an .mp4, .mov, .webm, or .mkv video", "error");
      return;
    }
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      toast(`Video is too large — max ${MAX_VIDEO_MB} MB`, "error");
      return;
    }
    setUploading(true);
    try {
      const urlRes = await fetch("/api/lipsync/upload-url", {
        method: "POST",
        headers: { "x-content-type": file.type },
      });
      const urlJson = await urlRes.json().catch(() => ({}));
      if (!urlRes.ok) throw new Error(urlJson.error ?? "Could not prepare upload");

      const putRes = await fetch(urlJson.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok) throw new Error("Upload failed — try again");

      setVideo({ file, path: urlJson.path });
      toast("Video uploaded — ready to lipsync", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Upload failed", "error");
    } finally {
      setUploading(false);
    }
  }

  function clearVideo() {
    setVideo(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function runLipsync() {
    if (!video?.path) {
      toast("Upload a video first", "error");
      return;
    }
    if (!voiceId) {
      toast("Select a voice clone first", "error");
      return;
    }
    if (!text.trim()) {
      toast("Type the line you want spoken", "error");
      return;
    }

    try {
      const { id } = await lipsyncs.create.mutateAsync({
        voiceId,
        text: text.trim(),
        videoPath: video.path,
      });
      setActiveId(id);
      setPollState({ status: "processing" });
      setVideo(null);
      if (inputRef.current) inputRef.current.value = "";
      toast("Lipsync job started — this can take a couple of minutes", "info");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not start lipsync", "error");
    }
  }

  const poll = useCallback(
    async (id: string) => {
      try {
        const status = await lipsyncs.getStatus(id);
        setPollState({ status: status.status, error: status.error ?? null });
        if (status.status === "done" || status.status === "error") {
          setActiveId(null);
          setPollState(null);
          void lipsyncs.refetch();
          if (status.status === "done") toast("Lipsync video is ready", "success");
        }
      } catch {
        // transient poll failure — try again next tick
      }
    },
    [lipsyncs]
  );

  useEffect(() => {
    if (!activeId) return;
    const timer = setInterval(() => void poll(activeId), POLL_MS);
    void poll(activeId);
    return () => clearInterval(timer);
  }, [activeId, poll]);

  const activeItem = lipsyncs.data?.find((l) => l.id === activeId);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground">
            <Clapperboard className="h-5 w-5 text-background" />
          </span>{" "}
          Lip Sync Studio
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Upload a video of a face, type a line, and pick one of your cloned voices. The mouth is
          re-synced to your voice and rendered as a new video — free, on open-source Wav2Lip.
        </p>
      </div>

      {readyVoices.length === 0 && !voicesLoading && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-600/30 bg-amber-500/10 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p className="text-sm text-amber-700">
            You need at least one ready voice clone.{" "}
            <a href="/clone" className="font-medium text-amber-800 underline">
              Clone a voice first
            </a>
            .
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="min-w-0 space-y-5">
          <section className="glass-card rounded-2xl p-5">
            <h2 className="mb-4 font-semibold">Source video</h2>

            <input
              ref={inputRef}
              type="file"
              accept={ALLOWED_TYPES.join(",")}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleVideoSelected(f);
                e.target.value = "";
              }}
            />

            {video ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-xl border border-emerald-600/30 bg-emerald-500/10 p-3">
                  <FileVideo className="h-8 w-8 shrink-0 text-emerald-600" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{video.file.name}</p>
                    <p className="text-xs text-emerald-700">
                      {(video.file.size / 1024 / 1024).toFixed(1)} MB
                    </p>
                  </div>
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                </div>
                <button
                  onClick={clearVideo}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-card py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                >
                  <X className="h-4 w-4" /> Remove video
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleVideoSelected(f);
                }}
                disabled={uploading}
                className="flex w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-muted/40 px-4 py-10 text-center transition-all hover:border-muted-foreground/50 hover:bg-muted disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
                ) : (
                  <Upload className="h-10 w-10 text-muted-foreground" />
                )}
                <div>
                  <p className="text-sm font-medium">
                    {uploading ? "Uploading…" : "Drag & drop a face video"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    or click to browse · .mp4, .mov, .webm, .mkv · max {MAX_VIDEO_MB} MB · up to
                    ~30s
                  </p>
                </div>
              </button>
            )}
          </section>

          <section className="glass-card rounded-2xl p-5">
            <h2 className="mb-4 font-semibold">Voice & script</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="lipsync-voice">Voice clone</Label>
                <Select
                  id="lipsync-voice"
                  value={voiceId}
                  onChange={(e) => setVoiceId(e.target.value)}
                  disabled={voicesLoading || readyVoices.length === 0}
                >
                  <option value="" disabled>
                    {voicesLoading ? "Loading voices…" : "Select a ready voice"}
                  </option>
                  {readyVoices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="lipsync-text">Line to speak</Label>
                <Textarea
                  id="lipsync-text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Type what the person should say with your voice…"
                  maxLength={1000}
                  className="min-h-[120px]"
                />
              </div>
              <Button
                className="w-full"
                size="lg"
                onClick={runLipsync}
                loading={lipsyncs.create.isPending}
                disabled={!video?.path || !voiceId || !text.trim() || lipsyncs.create.isPending}
              >
                {lipsyncs.create.isPending ? "Starting…" : "Sync Lips"}
              </Button>
            </div>
          </section>
        </div>

        <div className="min-w-0 space-y-5">
          {activeId && (
            <section className="glass-card rounded-2xl p-5">
              <h2 className="mb-3 font-semibold">Current job</h2>
              <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-4">
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {pollState?.status === "error"
                      ? "Lipsync failed"
                      : pollState?.status === "done"
                        ? "Lipsync complete"
                        : "Syncing lips…"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {activeItem ? `"${activeItem.text.slice(0, 80)}"` : "Waiting for the worker…"}{" "}
                    — usually 1–3 minutes on the free CPU worker.
                  </p>
                </div>
              </div>
            </section>
          )}

          <section className="glass-card min-h-[300px] rounded-2xl p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <History className="h-4 w-4 text-muted-foreground" /> Lip Sync History
              {lipsyncs.data && (
                <span className="text-xs text-muted-foreground">({lipsyncs.data.length})</span>
              )}
            </h2>

            {lipsyncs.isLoading && (
              <div className="flex items-center justify-center py-16 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
              </div>
            )}
            {!lipsyncs.isLoading && lipsyncs.data?.length === 0 && (
              <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                <Clapperboard className="h-10 w-10 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  No lipsync videos yet — upload a face video and sync your first one.
                </p>
              </div>
            )}

            {lipsyncs.data && lipsyncs.data.length > 0 && (
              <ul className="space-y-4">
                {lipsyncs.data.map((l) => (
                  <LipsyncItem key={l.id} lipsync={l} active={l.id === activeId} />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function LipsyncItem({ lipsync, active }: { lipsync: LipsyncVideo; active: boolean }) {
  const lipsyncs = useLipsyncs();
  const deleting = lipsyncs.remove.isPending && lipsyncs.remove.variables === lipsync.id;
  const [showVideo, setShowVideo] = useState(false);

  return (
    <li className={cn("rounded-xl border border-border bg-muted/40 p-4", active && "opacity-70")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold">{lipsync.voiceTitle}</p>
            <StatusBadge status={lipsync.status} />
          </div>
          <p className="line-clamp-2 text-xs text-muted-foreground">{lipsync.text}</p>
          <p className="mt-1 text-[10px] text-muted-foreground/70">
            {formatDateTime(lipsync.createdAt)}
          </p>
          {lipsync.status === "error" && lipsync.error && (
            <p className="mt-2 text-xs text-destructive">{lipsync.error}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {lipsync.status === "done" && (
            <button
              onClick={() => setShowVideo((s) => !s)}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              {showVideo ? "Hide" : "Watch"}
            </button>
          )}
          <a
            href={`/api/lipsync/${lipsync.id}/video?download=1`}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Download video"
            title="Download video"
          >
            <Download className="h-3.5 w-3.5" />
          </a>
          <button
            onClick={() => {
              if (confirm("Delete this lipsync video? The files will be removed.")) {
                lipsyncs.remove.mutate(lipsync.id);
              }
            }}
            disabled={deleting}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
            aria-label="Delete lipsync video"
          >
            {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {showVideo && lipsync.status === "done" && (
        <video
          src={`/api/lipsync/${lipsync.id}/video`}
          controls
          playsInline
          className="mt-3 w-full rounded-xl border border-border bg-background"
        />
      )}
    </li>
  );
}
