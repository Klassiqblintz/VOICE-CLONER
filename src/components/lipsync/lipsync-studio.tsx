"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Coins,
  Download,
  Eye,
  EyeOff,
  Film,
  ImageIcon,
  KeyRound,
  Loader2,
  Mic2,
  Music,
  Play,
  RefreshCw,
  RotateCcw,
  Share2,
  Sparkles,
  Upload,
  Video,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";

import "./lipsync.css";

type Mode = "avatar" | "video";
type AudioMode = "tts" | "upload";
type LipsyncStatus = "idle" | "uploading" | "queued" | "processing" | "success" | "failed";

interface Voice {
  id: string;
  title: string;
  fishModelId: string;
  state: string;
}

const PROMPT_PRESETS = [
  "A person talking naturally, upper body, studio lighting, photorealistic",
  "Close-up portrait, expressive face, cinematic lighting",
  "Half-body, professional, news anchor style, neutral background",
  "Full portrait, friendly smile, soft bokeh background, 4k detail",
];

const POLL_INTERVAL_MS = 5000;
const POLL_TIMEOUT_MS = 600_000;

export function LipsyncStudio() {
  const [mode, setMode] = useState<Mode>("avatar");

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);

  const [audioMode, setAudioMode] = useState<AudioMode>("tts");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreview, setAudioPreview] = useState<string | null>(null);

  const [voices, setVoices] = useState<Voice[]>([]);
  const [voicesLoading, setVoicesLoading] = useState(true);
  const [selectedVoice, setSelectedVoice] = useState("");
  const [ttsText, setTtsText] = useState("");
  const [ttsLoading, setTtsLoading] = useState(false);
  const [generatedAudioBlob, setGeneratedAudioBlob] = useState<Blob | null>(null);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);

  const [prompt, setPrompt] = useState(PROMPT_PRESETS[0]);
  const [resolution, setResolution] = useState<"480p" | "720p">("480p");
  const [videoEnhance, setVideoEnhance] = useState(false);
  const [lipVersion, setLipVersion] = useState<"1" | "2">("2");

  const [taskId, setTaskId] = useState<string | null>(null);
  const [status, setStatus] = useState<LipsyncStatus>("idle");
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);

  const [credits, setCredits] = useState<number | null>(null);
  const [creditsLoading, setCreditsLoading] = useState(true);
  const [hasDreamKey, setHasDreamKey] = useState(false);
  const [maskedKey, setMaskedKey] = useState<string | null>(null);
  const [keySource, setKeySource] = useState<"user" | "env" | "none">("none");
  const [keyDialogOpen, setKeyDialogOpen] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [keySaving, setKeySaving] = useState(false);
  const [showKey, setShowKey] = useState(false);

  const pollRef = useRef<number | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState<"image" | "video" | "audio" | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/voices");
        if (!res.ok) throw new Error("Failed to load voices");
        const data = (await res.json()) as { voices: Voice[] };
        if (!cancelled) {
          setVoices(data.voices ?? []);
          if (data.voices?.length) setSelectedVoice(data.voices[0].id);
        }
      } catch {
        if (!cancelled) toast("Could not load cloned voices", "error");
      } finally {
        if (!cancelled) setVoicesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchCredits = useCallback(async () => {
    setCreditsLoading(true);
    try {
      const res = await fetch("/api/lipsync/credits");
      const data = (await res.json()) as {
        credits?: number | null;
        hasKey?: boolean;
        maskedKey?: string | null;
        source?: "user" | "env" | "none";
      };
      if (res.ok) {
        setCredits(typeof data.credits === "number" ? data.credits : null);
        setHasDreamKey(Boolean(data.hasKey));
        setMaskedKey(data.maskedKey ?? null);
        setKeySource(data.source ?? "none");
      }
    } catch {
      /* ignore */
    } finally {
      setCreditsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCredits();
  }, [fetchCredits]);

  const saveDreamKey = useCallback(async () => {
    const v = keyInput.trim();
    if (!v) {
      toast("Paste your DreamFace API key (sk-…)", "error");
      return;
    }
    setKeySaving(true);
    try {
      const res = await fetch("/api/lipsync/key", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: v }),
      });
      const data = (await res.json()) as { error?: string; maskedKey?: string | null; credits?: number | null; hasKey?: boolean };
      if (!res.ok) throw new Error(data.error || "Failed to save key");
      setHasDreamKey(Boolean(data.hasKey));
      setMaskedKey(data.maskedKey ?? null);
      if (typeof data.credits === "number") setCredits(data.credits);
      else await fetchCredits();
      setKeySource("user");
      setKeyInput("");
      setKeyDialogOpen(false);
      toast(data.credits != null ? `Key activated — ${data.credits} credits` : "DreamFace key saved", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to save key", "error");
    } finally {
      setKeySaving(false);
    }
  }, [keyInput, fetchCredits]);

  const removeDreamKey = useCallback(async () => {
    setKeySaving(true);
    try {
      const res = await fetch("/api/lipsync/key", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: "" }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to remove key");
      await fetchCredits();
      toast("Personal key removed — using shared key", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to remove key", "error");
    } finally {
      setKeySaving(false);
    }
  }, [fetchCredits]);

  useEffect(() => {
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
      if (imagePreview) URL.revokeObjectURL(imagePreview);
      if (videoPreview) URL.revokeObjectURL(videoPreview);
      if (audioPreview) URL.revokeObjectURL(audioPreview);
      if (generatedAudioUrl) URL.revokeObjectURL(generatedAudioUrl);
    };
  }, [imagePreview, videoPreview, audioPreview, generatedAudioUrl]);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  const handleImageFiles = useCallback((files: FileList | File[] | null) => {
    if (!files) return;
    const f = Array.from(files).find((x) => x.type.startsWith("image/"));
    if (!f) {
      toast("Please select an image file", "error");
      return;
    }
    if (f.size > 20 * 1024 * 1024) {
      toast("Image too large (max 20 MB)", "error");
      return;
    }
    setImageFile(f);
    setImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
  }, []);

  const handleVideoFiles = useCallback((files: FileList | File[] | null) => {
    if (!files) return;
    const f = Array.from(files).find((x) => x.type.startsWith("video/"));
    if (!f) {
      toast("Please select a video file", "error");
      return;
    }
    if (f.size > 100 * 1024 * 1024) {
      toast("Video too large (max 100 MB). Try a shorter clip.", "error");
      return;
    }
    setVideoFile(f);
    setVideoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
  }, []);

  const handleAudioFiles = useCallback((files: FileList | File[] | null) => {
    if (!files) return;
    const f = Array.from(files).find((x) => x.type.startsWith("audio/"));
    if (!f) {
      toast("Please select an audio file", "error");
      return;
    }
    if (f.size > 20 * 1024 * 1024) {
      toast("Audio too large (max 20 MB). Try a shorter clip.", "error");
      return;
    }
    setAudioFile(f);
    setGeneratedAudioBlob(null);
    setGeneratedAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setAudioPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
  }, []);

  const generateTts = useCallback(async () => {
    if (!selectedVoice) {
      toast("Select a cloned voice first", "error");
      return;
    }
    if (!ttsText.trim()) {
      toast("Type some text to speak", "error");
      return;
    }
    setTtsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: ttsText.trim(),
          reference_id: selectedVoice,
          model: "s2.1-pro-free",
          variants: 1,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        generationId?: string;
        variants?: { audioUrl: string }[];
      };
      if (!res.ok) throw new Error(data.error || "TTS failed");
      const variant = data.variants?.[0];
      if (!variant?.audioUrl) throw new Error("No audio returned from TTS");

      const audioRes = await fetch(variant.audioUrl);
      if (!audioRes.ok) throw new Error("Could not fetch generated audio");
      const blob = await audioRes.blob();
      const url = URL.createObjectURL(blob);
      setGeneratedAudioBlob(blob);
      setGeneratedAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setAudioPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setAudioFile(null);
      toast("Voice generated — ready to lip-sync", "success");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "TTS failed";
      toast(msg, "error");
      setErrorMsg(msg);
    } finally {
      setTtsLoading(false);
    }
  }, [selectedVoice, ttsText]);

  const getEffectiveAudioFile = useCallback(async (): Promise<File | null> => {
    if (audioMode === "upload" && audioFile) return audioFile;
    if (generatedAudioBlob) {
      return new File([generatedAudioBlob], "tts-audio.mp3", { type: "audio/mpeg" });
    }
    return null;
  }, [audioMode, audioFile, generatedAudioBlob]);

  const DIRECT_THRESHOLD = 4 * 1024 * 1024;

  const parseJsonOrText = useCallback(async (res: Response): Promise<Record<string, unknown>> => {
    const text = await res.text();
    try {
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      return { error: text.slice(0, 600) || `Request failed (${res.status})` } as Record<string, unknown>;
    }
  }, []);

  const uploadDirect = useCallback(async (file: File, label: string): Promise<string> => {
    const polRes = await fetch("/api/lipsync/upload-policy");
    const polData = (await parseJsonOrText(polRes)) as {
      host?: string;
      dir?: string;
      accessId?: string;
      policy?: string;
      signature?: string;
      callback?: string;
      reqId?: string;
      error?: string;
    };
    if (!polRes.ok) throw new Error((polData.error as string) || "Could not get upload policy");
    const host = polData.host as string;
    const dir = polData.dir as string;
    const accessId = polData.accessId as string;
    const policy = polData.policy as string;
    const signature = polData.signature as string;
    const callback = polData.callback as string;
    const reqId = polData.reqId as string;
    const key = dir + file.name;
    const form = new FormData();
    form.append("key", key);
    form.append("policy", policy);
    form.append("OSSAccessKeyId", accessId);
    form.append("signature", signature);
    form.append("callback", callback);
    form.append("success_action_status", "200");
    form.append("file", file, file.name);
    const upRes = await fetch(host, { method: "POST", body: form });
    if (!upRes.ok) {
      const t = await upRes.text().catch(() => "");
      throw new Error(`Direct upload failed (${upRes.status}): ${t.slice(0, 300)}`);
    }
    let upJson: Record<string, unknown> | null = null;
    try {
      upJson = (await upRes.json()) as Record<string, unknown>;
    } catch {
      /* ignore */
    }
    const uploadReqId =
      ((upJson?.data as Record<string, unknown> | undefined)?.reqId as string | undefined) ??
      (upJson?.reqId as string | undefined) ??
      reqId;
    const finRes = await fetch("/api/lipsync/upload-finish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reqId: uploadReqId }),
    });
    const finData = (await parseJsonOrText(finRes)) as { url?: string; error?: string };
    if (!finRes.ok) throw new Error(finData.error || "Upload verification failed");
    const url = finData.url as string;
    if (!url) throw new Error("Upload verification failed: no URL");
    return url;
  }, [parseJsonOrText]);

  const pollStatus = useCallback(
    async (id: string, startedAt: number) => {
      try {
        const res = await fetch(`/api/lipsync/status?taskId=${encodeURIComponent(id)}`);
        const data = (await parseJsonOrText(res)) as {
          error?: string;
          status?: LipsyncStatus;
          outputUrl?: string | null;
          reason?: string | null;
          code?: number;
        };
        if (!res.ok) {
          if (res.status === 401) throw new Error("Please log in again");
          throw new Error((data.error as string) || `Status check failed (${res.status})`);
        }
        const st = (data.status as LipsyncStatus) ?? "processing";
        if (st === "success" && data.outputUrl) {
          setStatus("success");
          setOutputUrl(data.outputUrl);
          stopPolling();
          void fetchCredits();
          toast("Video ready!", "success");
          try {
            const h = JSON.parse(localStorage.getItem("lipsync-history") || "[]") as unknown[];
            const entry = {
              taskId: id,
              mode,
              outputUrl: data.outputUrl,
              createdAt: new Date().toISOString(),
            };
            localStorage.setItem("lipsync-history", JSON.stringify([entry, ...h].slice(0, 20)));
          } catch {
            /* ignore */
          }
          return;
        }
        if (st === "failed") {
          setStatus("failed");
          setReason(data.reason || "Task failed");
          setErrorMsg(data.reason || "Generation failed");
          stopPolling();
          return;
        }
        if (st === "processing" || st === "queued") {
          setStatus(st);
        }
        if (Date.now() - startedAt > POLL_TIMEOUT_MS) {
          setStatus("failed");
          setErrorMsg("Timed out waiting for result (10 min). Try again.");
          stopPolling();
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Poll failed";
        if (Date.now() - startedAt > POLL_TIMEOUT_MS) {
          setStatus("failed");
          setErrorMsg(msg);
          stopPolling();
        }
      }
    },
    [mode, stopPolling, fetchCredits, parseJsonOrText]
  );

  const submit = useCallback(async () => {
    setErrorMsg(null);
    setReason(null);
    setOutputUrl(null);

    const audioForSubmit = await getEffectiveAudioFile();
    if (!audioForSubmit) {
      toast(audioMode === "tts" ? "Generate audio first (pick a voice + type text)" : "Upload an audio file", "error");
      return;
    }

    if (mode === "avatar") {
      if (!imageFile) {
        toast("Upload a portrait photo", "error");
        return;
      }
      if (!prompt.trim()) {
        toast("Add a prompt describing the avatar style", "error");
        return;
      }
    } else {
      if (!videoFile) {
        toast("Upload a video", "error");
        return;
      }
    }

    setStatus("uploading");
    try {
      const shouldDirect =
        (imageFile && imageFile.size > DIRECT_THRESHOLD) ||
        (videoFile && videoFile.size > DIRECT_THRESHOLD) ||
        audioForSubmit.size > DIRECT_THRESHOLD;

      const submitWithBusyRetry = async (
        url: string,
        form: FormData,
        label: string
      ): Promise<{ taskId: string }> => {
        const delays = [5000, 10000, 20000, 30000];
        let lastErr: string | null = null;
        let lastCode: number | undefined;
        for (let attempt = 0; attempt <= delays.length; attempt++) {
          const res = await fetch(url, { method: "POST", body: form });
          const data = (await parseJsonOrText(res)) as { taskId?: string; error?: string; code?: number };
          if (res.ok && data.taskId) return { taskId: data.taskId as string };
          const code = (data.code as number | undefined) ?? (String(data.error).includes("13015") ? 13015 : undefined);
          const isBusy = code === 13015 || String(data.error ?? "").toLowerCase().includes("service busy");
          lastErr = (data.error as string) || `${label} failed (${res.status})`;
          lastCode = code;
          if (isBusy && attempt < delays.length) {
            const wait = delays[attempt];
            setStatus("queued");
            setErrorMsg(`Free-tier queue busy — retrying in ${Math.round(wait / 1000)}s… (attempt ${attempt + 1}/${delays.length})`);
            toast(`DreamFace busy — retrying in ${Math.round(wait / 1000)}s…`, "info");
            await new Promise((r) => setTimeout(r, wait));
            continue;
          }
          const err = new Error(lastErr) as Error & { code?: number };
          (err as unknown as Record<string, unknown>).code = lastCode;
          throw err;
        }
        throw new Error(lastErr || "Service busy — please try again");
      };

      if (mode === "avatar") {
        const form = new FormData();
        if (shouldDirect) {
          const [imageUrl, audioUrl] = await Promise.all([
            uploadDirect(imageFile as File, "image"),
            uploadDirect(audioForSubmit, "audio"),
          ]);
          form.append("imageUrl", imageUrl);
          form.append("audioUrl", audioUrl);
        } else {
          form.append("image", imageFile as Blob, imageFile?.name ?? "image.jpg");
          form.append("audio", audioForSubmit, audioForSubmit.name || "audio.mp3");
        }
        form.append("prompt", prompt.trim());
        form.append("resolution", resolution);
        const { taskId } = await submitWithBusyRetry("/api/lipsync/dreamavatar", form, "DreamAvatar");
        setTaskId(taskId);
        setStatus("queued");
        setErrorMsg(null);
        toast("Job queued — polling for result…", "info");
        const startedAt = Date.now();
        await pollStatus(taskId, startedAt);
        pollRef.current = window.setInterval(() => void pollStatus(taskId, startedAt), POLL_INTERVAL_MS);
        return;
      }

      const form2 = new FormData();
      if (shouldDirect) {
        const [videoUrl, audioUrl] = await Promise.all([
          uploadDirect(videoFile as File, "video"),
          uploadDirect(audioForSubmit, "audio"),
        ]);
        form2.append("videoUrl", videoUrl);
        form2.append("audioUrl", audioUrl);
      } else {
        form2.append("video", videoFile as Blob, videoFile?.name ?? "video.mp4");
        form2.append("audio", audioForSubmit, audioForSubmit.name || "audio.mp3");
      }
      form2.append("version", lipVersion);
      if (videoEnhance) form2.append("videoEnhance", "1");
      const { taskId } = await submitWithBusyRetry("/api/lipsync/lipsync", form2, "Lip-sync");
      setTaskId(taskId);
      setStatus("queued");
      setErrorMsg(null);
      toast("Job queued — polling for result…", "info");
      const startedAt = Date.now();
      await pollStatus(taskId, startedAt);
      pollRef.current = window.setInterval(() => void pollStatus(taskId, startedAt), POLL_INTERVAL_MS);
    } catch (e) {
      let msg = e instanceof Error ? e.message : "Failed to start job";
      if (/service busy/i.test(msg) || String((e as unknown as Record<string, unknown>)?.code) === "13015") {
        msg = "DreamFace free-tier queue is busy — we retried 4× automatically. Please wait 2–3 minutes and try again, or top up at api.newportai.com for priority queue. Tip: use a shorter clip (10–15s) and 480p to use fewer credits.";
      }
      setErrorMsg(msg);
      setStatus("failed");
      toast(msg, "error");
    }
  }, [
    audioMode,
    getEffectiveAudioFile,
    imageFile,
    lipVersion,
    mode,
    pollStatus,
    prompt,
    resolution,
    uploadDirect,
    parseJsonOrText,
    videoEnhance,
    videoFile,
  ]);

  const handleCamera = useCallback(async () => {
    try {
      const { pickCameraPhoto, hapticImpact } = await import("@/lib/native");
      const file = await pickCameraPhoto();
      if (file) {
        handleImageFiles([file]);
        hapticImpact();
        toast("Photo captured", "success");
      }
    } catch {
      toast("Camera not available — use browse instead", "error");
    }
  }, [handleImageFiles]);

  const handleShare = useCallback(async () => {
    if (!outputUrl) return;
    try {
      const { shareFile, hapticImpact } = await import("@/lib/native");
      hapticImpact();
      await shareFile(outputUrl, "Lip Sync Video", "Generated with Klassiq Klones — www.webdeploy.click");
    } catch {
      window.open(outputUrl, "_blank");
    }
  }, [outputUrl]);

  const reset = useCallback(() => {
    stopPolling();
    setTaskId(null);
    setStatus("idle");
    setOutputUrl(null);
    setErrorMsg(null);
    setReason(null);
  }, [stopPolling]);

  const isBusy = status === "uploading" || status === "queued" || status === "processing";

  return (
    <div className="space-y-6">
      <div className="ls-status-bar flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm font-medium text-foreground">
            <Coins className="h-4 w-4 text-muted-foreground" />
            {creditsLoading ? "Checking credits…" : credits != null ? `${credits} credits left` : hasDreamKey || keySource !== "none" ? "Credits unavailable" : "No key set"}
          </span>
          {maskedKey && (
            <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex">
              <KeyRound className="h-3.5 w-3.5" />
              <span className="font-mono">{showKey ? maskedKey.replace(/•/g, "") : maskedKey}</span>
              <button type="button" onClick={() => setShowKey((v) => !v)} className="rounded p-1 hover:bg-muted" aria-label={showKey ? "Hide key" : "Reveal key"}>
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase tracking-wide">{keySource === "user" ? "Your key" : "Shared"}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => void fetchCredits()} disabled={creditsLoading}>
            <RefreshCw className={cn("h-4 w-4", creditsLoading && "animate-spin")} />
            Refresh
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setKeyDialogOpen(true)}>
            <KeyRound className="h-4 w-4" />
            {hasDreamKey ? "Change API key" : "Activate API key"}
          </Button>
        </div>
      </div>

      <Dialog open={keyDialogOpen} onOpenChange={setKeyDialogOpen} title="DreamFace API key" description="Bring your own key — your 50 free credits, your usage. Stored per account, masked by default.">
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
            Get a free key at{" "}
            <a href="https://api.newportai.com" target="_blank" rel="noreferrer" className="font-medium text-foreground underline underline-offset-2">
              api.newportai.com
            </a>{" "}
            (50 credits, no card). We validate before saving — no generation attempted until the key is good.
          </div>
          {maskedKey && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2">
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <KeyRound className="h-4 w-4" />
                Current: <span className="font-mono text-foreground">{showKey ? maskedKey : maskedKey}</span>
              </span>
              <button type="button" onClick={() => setShowKey((v) => !v)} className="rounded p-1 hover:bg-muted">
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="dreamface-key" className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-muted-foreground" />
              DreamFace API key
            </Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id="dreamface-key"
                  type={showKey ? "text" : "password"}
                  placeholder="sk-…"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  disabled={keySaving}
                  autoComplete="off"
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                  aria-label={showKey ? "Hide" : "Show"}
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
          <div className="flex justify-between gap-2">
            {hasDreamKey ? (
              <Button type="button" variant="ghost" onClick={removeDreamKey} disabled={keySaving} loading={keySaving}>
                Use shared key
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setKeyDialogOpen(false)} disabled={keySaving}>
                Cancel
              </Button>
              <Button type="button" onClick={saveDreamKey} disabled={keySaving || !keyInput.trim()} loading={keySaving}>
                Validate & Save
              </Button>
            </div>
          </div>
        </div>
      </Dialog>

      <div className="ls-mode-switcher flex flex-wrap gap-1 rounded-xl p-1.5">
        <button
          type="button"
          onClick={() => setMode("avatar")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium transition-colors",
            mode === "avatar"
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Wand2 className="h-4 w-4" />
          Photo Avatar
          <span className="hidden sm:inline text-xs opacity-70">image + audio → video</span>
        </button>
        <button
          type="button"
          onClick={() => setMode("video")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium transition-colors",
            mode === "video"
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Film className="h-4 w-4" />
          Video Lip-Sync
          <span className="hidden sm:inline text-xs opacity-70">video + audio → synced</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {mode === "avatar" ? (
            <div className="ls-upload-panel rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-muted-foreground" />
                <Label className="text-sm font-semibold text-foreground">Portrait photo</Label>
                <span className="text-xs text-muted-foreground">PNG / JPG / WebP · max 20 MB</span>
              </div>
              <div
                className={cn(
                  "group relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
                  dragging === "image" ? "border-accent bg-accent/5" : "border-border bg-muted/40",
                  imagePreview && "border-solid bg-card p-2"
                )}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging("image");
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  dragDepth.current = Math.max(0, dragDepth.current - 1);
                  if (dragDepth.current === 0) setDragging(null);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  dragDepth.current += 1;
                  setDragging("image");
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  dragDepth.current = 0;
                  setDragging(null);
                  handleImageFiles(e.dataTransfer.files);
                }}
              >
                {imagePreview ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imagePreview} alt="Portrait preview" className="max-h-[320px] w-full rounded-lg object-contain" />
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => imageInputRef.current?.click()}>
                        Change photo
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleCamera}>
                        <Camera className="h-4 w-4" />
                        Camera
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setImageFile(null);
                          if (imagePreview) URL.revokeObjectURL(imagePreview);
                          setImagePreview(null);
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <Upload className={cn("h-8 w-8", dragging === "image" ? "text-accent" : "text-muted-foreground")} />
                    <p className="text-sm text-muted-foreground">
                      Drop a portrait here or{" "}
                      <button
                        type="button"
                        className="font-medium text-foreground underline underline-offset-2"
                        onClick={() => imageInputRef.current?.click()}
                      >
                        browse
                      </button>
                    </p>
                    <p className="text-xs text-muted-foreground">Frontal face, good lighting works best</p>
                    <Button variant="outline" size="sm" onClick={handleCamera} className="mt-2">
                      <Camera className="h-4 w-4" />
                      Take photo
                    </Button>
                  </>
                )}
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageFiles(e.target.files)}
                />
              </div>

              <div className="mt-4 space-y-3">
                <Label className="text-xs text-muted-foreground">Avatar prompt</Label>
                <Textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe the avatar style…"
                  rows={2}
                />
                <div className="flex flex-wrap gap-1.5">
                  {PROMPT_PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPrompt(p)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs transition-colors",
                        prompt === p
                          ? "border-foreground bg-foreground text-background"
                          : "border-border bg-card text-muted-foreground hover:bg-muted"
                      )}
                    >
                      {p.slice(0, 28)}…
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <Label className="mb-1 block text-xs text-muted-foreground">Resolution</Label>
                <Select value={resolution} onChange={(e) => setResolution(e.target.value as "480p" | "720p")}>
                  <option value="480p">480p — faster, fewer credits</option>
                  <option value="720p">720p — sharper</option>
                </Select>
              </div>
            </div>
          ) : (
            <div className="ls-upload-panel rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-2">
                <Video className="h-4 w-4 text-muted-foreground" />
                <Label className="text-sm font-semibold text-foreground">Source video</Label>
                <span className="text-xs text-muted-foreground">MP4 / MOV / WebM · max 100 MB</span>
              </div>
              <div
                className={cn(
                  "group relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
                  dragging === "video" ? "border-accent bg-accent/5" : "border-border bg-muted/40",
                  videoPreview && "border-solid bg-card p-2"
                )}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging("video");
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  dragDepth.current = Math.max(0, dragDepth.current - 1);
                  if (dragDepth.current === 0) setDragging(null);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  dragDepth.current += 1;
                  setDragging("video");
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  dragDepth.current = 0;
                  setDragging(null);
                  handleVideoFiles(e.dataTransfer.files);
                }}
              >
                {videoPreview ? (
                  <>
                    <video src={videoPreview} controls className="max-h-[320px] w-full rounded-lg bg-black" playsInline />
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => videoInputRef.current?.click()}>
                        Change video
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setVideoFile(null);
                          if (videoPreview) URL.revokeObjectURL(videoPreview);
                          setVideoPreview(null);
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <Film className={cn("h-8 w-8", dragging === "video" ? "text-accent" : "text-muted-foreground")} />
                    <p className="text-sm text-muted-foreground">
                      Drop a video here or{" "}
                      <button
                        type="button"
                        className="font-medium text-foreground underline underline-offset-2"
                        onClick={() => videoInputRef.current?.click()}
                      >
                        browse
                      </button>
                    </p>
                    <p className="text-xs text-muted-foreground">Face clearly visible, 10–30s works best</p>
                  </>
                )}
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => handleVideoFiles(e.target.files)}
                />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <Label className="mb-1 block text-xs text-muted-foreground">Version</Label>
                  <Select value={lipVersion} onChange={(e) => setLipVersion(e.target.value as "1" | "2")}>
                    <option value="2">v2.0 — best sync + vocal split</option>
                    <option value="1">v1 — fast</option>
                  </Select>
                </div>
                <label className="flex items-center gap-2 pt-6 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={videoEnhance}
                    onChange={(e) => setVideoEnhance(e.target.checked)}
                    className="h-4 w-4 rounded border-border"
                  />
                  Enhance output
                </label>
              </div>
            </div>
          )}

          <div className="ls-upload-panel rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Music className="h-4 w-4 text-muted-foreground" />
                <Label className="text-sm font-semibold text-foreground">Audio</Label>
              </div>
              <div className="flex gap-1 rounded-lg bg-muted p-1">
                <button
                  type="button"
                  onClick={() => setAudioMode("tts")}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    audioMode === "tts" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="inline-flex items-center gap-1">
                    <Mic2 className="h-3.5 w-3.5" />
                    Cloned voice
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setAudioMode("upload")}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    audioMode === "upload" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="inline-flex items-center gap-1">
                    <Upload className="h-3.5 w-3.5" />
                    Upload
                  </span>
                </button>
              </div>
            </div>

            {audioMode === "tts" ? (
              <div className="space-y-3">
                <div>
                  <Label className="mb-1 block text-xs text-muted-foreground">Voice</Label>
                  <Select
                    value={selectedVoice}
                    disabled={voicesLoading || voices.length === 0}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                  >
                    {voicesLoading && <option value="">Loading voices…</option>}
                    {!voicesLoading && voices.length === 0 && <option value="">No cloned voices yet — clone one first</option>}
                    {voices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label className="mb-1 block text-xs text-muted-foreground">Text to speak (max ~30s for best credits)</Label>
                  <Textarea
                    value={ttsText}
                    onChange={(e) => setTtsText(e.target.value)}
                    placeholder="Hello! This is my cloned voice speaking…"
                    rows={3}
                    maxLength={600}
                  />
                  <p className="mt-1 text-xs text-muted-foreground">{ttsText.length}/600</p>
                </div>
                <Button type="button" variant="outline" onClick={generateTts} loading={ttsLoading} disabled={!selectedVoice || !ttsText.trim()}>
                  {!ttsLoading && <Sparkles className="h-4 w-4" />}
                  Generate voice
                </Button>
                {generatedAudioUrl && (
                  <div className="rounded-xl border border-border bg-muted/40 p-3">
                    <p className="mb-2 text-xs font-medium text-foreground">Generated preview</p>
                    <audio src={generatedAudioUrl} controls className="w-full" />
                  </div>
                )}
              </div>
            ) : (
              <div
                className={cn(
                  "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
                  dragging === "audio" ? "border-accent bg-accent/5" : "border-border bg-muted/40"
                )}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging("audio");
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  dragDepth.current = Math.max(0, dragDepth.current - 1);
                  if (dragDepth.current === 0) setDragging(null);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  dragDepth.current += 1;
                  setDragging("audio");
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  dragDepth.current = 0;
                  setDragging(null);
                  handleAudioFiles(e.dataTransfer.files);
                }}
              >
                {audioPreview && audioFile ? (
                  <>
                    <p className="text-sm font-medium text-foreground">{audioFile.name}</p>
                    <audio src={audioPreview} controls className="w-full max-w-sm" />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setAudioFile(null);
                        if (audioPreview) URL.revokeObjectURL(audioPreview);
                        setAudioPreview(null);
                      }}
                    >
                      Remove
                    </Button>
                  </>
                ) : generatedAudioUrl ? (
                  <>
                    <p className="text-sm font-medium text-foreground">Using generated voice</p>
                    <audio src={generatedAudioUrl} controls className="w-full max-w-sm" />
                  </>
                ) : (
                  <>
                    <Music className={cn("h-6 w-6", dragging === "audio" ? "text-accent" : "text-muted-foreground")} />
                    <p className="text-sm text-muted-foreground">
                      Drop audio here or{" "}
                      <button
                        type="button"
                        className="font-medium text-foreground underline underline-offset-2"
                        onClick={() => audioInputRef.current?.click()}
                      >
                        browse
                      </button>
                    </p>
                    <p className="text-xs text-muted-foreground">MP3 / WAV / M4A · max 20 MB</p>
                  </>
                )}
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => handleAudioFiles(e.target.files)}
                />
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="ls-create-panel rounded-2xl p-5">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Sparkles className="h-4 w-4" />
              Create
            </h3>
            <p className="mb-4 text-xs text-muted-foreground">
              {mode === "avatar"
                ? "Photo + audio→talking avatar via DreamAvatar 3.0 Fast (4–15s, ~2 credits for 30s HD)."
                : "Video + audio→lip-synced video via LipSync 2.0. Keep clips under 30s for best results."}
            </p>

            <div className="space-y-3">
              <Button type="button" onClick={submit} loading={isBusy} disabled={isBusy} className="w-full" size="lg">
                {!isBusy && <Play className="h-4 w-4" />}
                {status === "uploading"
                  ? "Uploading to DreamFace…"
                  : status === "queued"
                    ? "Queued…"
                    : status === "processing"
                      ? "Generating…"
                      : mode === "avatar"
                        ? "Generate Talking Avatar"
                        : "Generate Lip-Sync"}
              </Button>

              {taskId && (
                <p className="break-all text-center text-xs text-muted-foreground">
                  Task: <span className="font-mono text-foreground">{taskId}</span>
                </p>
              )}

              {(status === "queued" || status === "processing" || status === "uploading") && (
                <div className="space-y-1 text-center">
                  <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {status === "uploading" ? "Uploading files to DreamFace…" : "DreamFace is generating — polling every 5s…"}
                  </div>
                  {errorMsg && /service busy|retrying|queue/i.test(errorMsg) && (
                    <p className="text-xs text-amber-600">{errorMsg}</p>
                  )}
                </div>
              )}

              {status === "success" && outputUrl && (
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-xl border border-border bg-black">
                    <video src={outputUrl} controls autoPlay playsInline className="w-full" />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        const a = document.createElement("a");
                        a.href = outputUrl;
                        a.download = `lipsync-${taskId ?? Date.now()}.mp4`;
                        a.target = "_blank";
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                      }}
                    >
                      <Download className="h-4 w-4" />
                      Download
                    </Button>
                    <Button type="button" variant="outline" onClick={handleShare} className="flex-1">
                      <Share2 className="h-4 w-4" />
                      Share
                    </Button>
                    <Button type="button" variant="ghost" onClick={reset}>
                      <RotateCcw className="h-4 w-4" />
                      New
                    </Button>
                  </div>
                </div>
              )}

              {status === "failed" && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3">
                  <p className="flex items-center gap-2 text-sm font-medium text-destructive">
                    <AlertCircle className="h-4 w-4" />
                    Generation failed
                  </p>
                  <p className="mt-1 break-words text-xs text-muted-foreground">{errorMsg ?? reason ?? "Unknown error"}</p>
                  <Button type="button" variant="outline" size="sm" className="mt-3" onClick={reset}>
                    Try again
                  </Button>
                </div>
              )}

              {errorMsg && status === "idle" && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3">
                  <p className="text-xs text-destructive">{errorMsg}</p>
                </div>
              )}
            </div>

            <div className="mt-4 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">How it works</p>
              <ol className="mt-1 list-decimal space-y-1 pl-4">
                <li>Your files are uploaded to DreamFace (api.newportai.com) for processing.</li>
                <li>We poll every 5s until the video is ready (usually 15–60s).</li>
                <li>Result is a public MP4 URL — download or share it. History saved locally.</li>
              </ol>
              <p className="mt-2">
                Need an API key? Get 50 free credits at{" "}
                <a href="https://api.newportai.com" target="_blank" rel="noreferrer" className="underline">
                  api.newportai.com
                </a>{" "}
                → add <code className="rounded bg-card px-1 py-0.5">DREAMFACE_API_KEY</code> to env.
              </p>
            </div>
          </div>

          <div className="ls-tips-card rounded-2xl p-4">
            <h4 className="mb-2 text-xs font-semibold text-foreground">Tips</h4>
            <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
              <li>Portrait: frontal, neutral expression, good lighting, no sunglasses.</li>
              <li>Audio: clear speech, minimal music/background noise.</li>
              <li>Keep clips 10–30s for fastest/cheapest results.</li>
              <li>Cloned voices work great — generate TTS here, then lip-sync.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
