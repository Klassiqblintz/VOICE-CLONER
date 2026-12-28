"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/store/toast";
import {
  Download,
  ClipboardPaste,
  PlayCircle,
  Camera,
  Book,
  XCircle,
  Eye,
  CheckCircle2,
  Image,
} from "lucide-react";

type DownloaderFormat = {
  formatId: string;
  quality: string;
  mimeType: string;
  downloadUrl: string;
  fileSize?: number;
  note?: string;
};

type DownloaderResult = {
  platform: string;
  title?: string;
  thumbnail?: string;
  duration?: number;
  formats: DownloaderFormat[];
};

const platformIcons: Record<string, typeof PlayCircle> = {
  youtube: PlayCircle,
  instagram: Camera,
  facebook: Book,
  x: XCircle,
};

const platformLabels: Record<string, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  x: "X (Twitter)",
};

function formatBytes(bytes?: number): string {
  if (!bytes) return "—";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function UniversalDownloaderPanel() {
  const [url, setUrl] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [analysis, setAnalysis] = useState<DownloaderResult | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<DownloaderFormat | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async () => {
    const trimmed = url.trim();
    if (!trimmed) {
      toast("Paste a media URL first", "error");
      return;
    }
    setAnalyzing(true);
    setAnalysis(null);
    setSelectedFormat(null);
    setError(null);
    try {
      const res = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errorMsg = data.error || "Analysis failed";
        setError(errorMsg);
        toast(errorMsg, "error");
        return;
      }
      setAnalysis(data);
      toast("Media analyzed. Choose a format below.", "success");
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Network error. Please try again.";
      setError(errorMsg);
      toast(errorMsg, "error");
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrl(text.trim());
        toast("URL pasted", "info");
      }
    } catch {
      toast("Clipboard unavailable. Paste manually.", "error");
    }
  };

  const handleDownload = async () => {
    if (!analysis || !selectedFormat) {
      toast("Select a format first", "error");
      return;
    }
    setDownloading(true);
    try {
      // Use the streaming endpoint to deliver the file
      const params = new URLSearchParams({
        url: selectedFormat.downloadUrl,
        name: analysis.title ?? "media",
        ext: selectedFormat.mimeType.includes("audio") ? "mp3" : selectedFormat.mimeType.includes("image") ? "jpg" : "mp4",
      });

      // Create a temporary anchor to trigger download
      const a = document.createElement("a");
      a.href = `/api/download/file?${params.toString()}`;
      a.download = `${analysis.title ?? "media"}.${selectedFormat.mimeType.includes("audio") ? "mp3" : selectedFormat.mimeType.includes("image") ? "jpg" : "mp4"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      toast("Download started — check your browser downloads.", "success");
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Download failed. Please try again.";
      toast(errorMsg, "error");
    } finally {
      setDownloading(false);
    }
  };

  const PlatformIcon = analysis ? platformIcons[analysis.platform] ?? Eye : Eye;

  return (
    <div className="space-y-6">
      {/* URL input card */}
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <Label htmlFor="media-url" className="sr-only">
              Media URL
            </Label>
            <div className="flex gap-2">
              <Input
                id="media-url"
                type="url"
                inputMode="url"
                autoComplete="off"
                placeholder="Paste a YouTube / Instagram / Facebook URL…"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAnalyze();
                }}
                disabled={analyzing}
                className="h-11 text-base"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handlePaste}
                disabled={analyzing}
                aria-label="Paste from clipboard"
                className="h-11 w-11 shrink-0"
              >
                <ClipboardPaste className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <Button type="button" onClick={handleAnalyze} loading={analyzing} className="h-11 px-6">
            <Eye className="h-4 w-4" />
            Analyze
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Files are streamed directly to your device. Nothing is permanently stored by Klassiq-Klones.
        </p>
        <p className="mt-1 text-xs text-muted-foreground/70">
          Supported: YouTube, Instagram, Facebook. X (Twitter) coming soon.
        </p>
      </div>

      {/* Error state */}
      {error && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
            <div>
              <p className="text-sm font-medium text-destructive">{error}</p>
              <button
                type="button"
                onClick={() => setError(null)}
                className="mt-2 text-xs text-destructive/70 hover:text-destructive"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Analysis result */}
      {analysis && (
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          {/* Media info header */}
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="w-full shrink-0 overflow-hidden rounded-xl border border-border bg-muted sm:w-48">
              {analysis.thumbnail ? (
                <img
                  src={analysis.thumbnail}
                  alt={analysis.title ?? "Media thumbnail"}
                  className="aspect-video w-full object-cover"
                />
              ) : (
                <div className="flex aspect-video items-center justify-center">
                  <Image className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <PlatformIcon className="h-4 w-4 text-secondary" />
                <span className="text-xs font-medium uppercase tracking-wide text-secondary">
                  {platformLabels[analysis.platform] ?? analysis.platform}
                </span>
              </div>
              <h2 className="truncate text-lg font-semibold text-foreground">
                {analysis.title ?? "Untitled media"}
              </h2>
            </div>
          </div>

          {/* Format list */}
          <div className="border-t border-border p-5 sm:p-6">
            <p className="mb-3 text-sm text-muted-foreground">Available formats</p>
            {analysis.formats.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No downloadable formats found. The post may be private or unsupported.
              </p>
            ) : (
              <div className="space-y-2">
                {analysis.formats.map((fmt) => {
                  const selected = selectedFormat?.formatId === fmt.formatId;
                  return (
                    <button
                      key={fmt.formatId}
                      type="button"
                      onClick={() => setSelectedFormat(fmt)}
                      className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                        selected
                          ? "border-primary bg-primary/10 ring-1 ring-primary"
                          : "border-border bg-muted hover:border-secondary/50"
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                          selected ? "bg-primary text-primary-foreground" : "bg-elevated text-secondary"
                        }`}
                      >
                        {fmt.quality === "audio" ? "♪" : fmt.quality}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-foreground">
                          {fmt.quality === "audio" ? "Audio Only" : fmt.quality}
                          {fmt.mimeType.includes("video") ? " · MP4" : fmt.mimeType.includes("image") ? " · Image" : ""}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          Size: {formatBytes(fmt.fileSize)}
                        </span>
                      </span>
                      {selected && <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />}
                    </button>
                  );
                })}
              </div>
            )}

            {analysis.formats.length > 0 && (
              <Button
                type="button"
                onClick={handleDownload}
                disabled={!selectedFormat || downloading}
                className="mt-4 w-full sm:w-auto"
                size="lg"
              >
                <Download className="h-5 w-5" />
                {selectedFormat
                  ? `Download ${selectedFormat.quality === "audio" ? "Audio" : selectedFormat.quality}`
                  : "Select a format to download"}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Empty state */}
      {!analysis && !analyzing && (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center">
          <XCircle className="mx-auto h-10 w-10 text-muted-foreground/50" />
          <p className="mt-3 text-sm text-muted-foreground">
            Paste a media URL and press Analyze. Works with YouTube, Instagram, and Facebook.
          </p>
          <p className="mt-1 text-xs text-muted-foreground/60">
            X (Twitter) downloads are coming soon.
          </p>
        </div>
      )}
    </div>
  );
}
