"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Clapperboard,
  Download,
  Film,
  Image as ImageIcon,
  Music,
  Search,
  Video,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/store/toast";
import { TemplateGallery } from "@/components/news-video/template-gallery";
import { SceneList } from "@/components/news-video/scene-editor";
import { AvatarSettings } from "@/components/news-video/avatar-settings";
import { drawFrame } from "@/lib/news-video/draw";
import { renderNewsVideo } from "@/lib/news-video/renderer";
import { synthesizeAllScenes, fetchVoices } from "@/lib/news-video/audio";
import { makeStoryboardFromTemplate, type NewsTemplate } from "@/lib/news-video/templates";
import { totalStoryboardDuration, type AssetSearchResult, type MusicTrack, type Storyboard, type Voice } from "@/lib/news-video/types";

const THEME_OPTIONS: { value: Storyboard["theme"]; label: string }[] = [
  { value: "news-mono", label: "Classic Mono" },
  { value: "warning-red", label: "Breaking Red" },
  { value: "studio-dark", label: "Studio Dark" },
  { value: "tech-blue", label: "Tech Blue" },
  { value: "finance-gold", label: "Finance Gold" },
  { value: "weather-sky", label: "Weather Sky" },
  { value: "sports-green", label: "Sports Green" },
  { value: "health-teal", label: "Health Teal" },
  { value: "opinion-rose", label: "Opinion Rose" },
  { value: "community-orange", label: "Community Orange" },
  { value: "morning-sun", label: "Morning Sun" },
  { value: "creator-purple", label: "Creator Purple" },
  { value: "special-ink", label: "Special Ink" },
];

export function NewsVideoEditor() {
  const [selectedTemplate, setSelectedTemplate] = useState<NewsTemplate | null>(null);
  const [storyboard, setStoryboard] = useState<Storyboard | null>(null);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>("");
  const [speed, setSpeed] = useState(1);
  const [musicQuery, setMusicQuery] = useState("");
  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([]);
  const [searchingMusic, setSearchingMusic] = useState(false);
  const [assetQuery, setAssetQuery] = useState("");
  const [assetResults, setAssetResults] = useState<AssetSearchResult[]>([]);
  const [searchingAssets, setSearchingAssets] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [history, setHistory] = useState<Array<{ id: string; title: string; outputUrl: string; createdAt: string }>>([]);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const previewAnimRef = useRef<number | null>(null);
  const [avatarImage, setAvatarImage] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const resp = await fetch("/api/news-video/jobs");
      if (!resp.ok) return;
      const data = await resp.json();
      setHistory(data.jobs || []);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchVoices()
        .then((v) => {
          setVoices(v);
          if (v.length > 0) setSelectedVoice((cur) => cur || v[0].id);
        })
        .catch(() => toast("Could not load voices", "error"));
      loadHistory();
    }, 0);
    return () => clearTimeout(t);
  }, [loadHistory]);

  const handlePickTemplate = useCallback((tpl: NewsTemplate) => {
    const sb = makeStoryboardFromTemplate(tpl) as Storyboard;
    setStoryboard(sb);
    setSelectedTemplate(tpl);
    setPreviewUrl(null);
    setAvatarImage(sb.avatar?.imageUrl || null);
  }, []);

  const backToTemplates = useCallback(() => {
    setSelectedTemplate(null);
    setStoryboard(null);
    setPreviewUrl(null);
    setShowPreview(false);
  }, []);

  const updateStoryboard = useCallback((sb: Storyboard) => {
    setStoryboard(sb);
    if (sb.avatar?.imageUrl) setAvatarImage(sb.avatar.imageUrl);
  }, []);

  const searchMusic = useCallback(async () => {
    if (!musicQuery.trim()) return;
    setSearchingMusic(true);
    try {
      const resp = await fetch(`/api/news-video/music?q=${encodeURIComponent(musicQuery)}`);
      const data = await resp.json();
      setMusicTracks(data.tracks || []);
      if ((data.tracks || []).length === 0) toast("No music found", "info");
    } catch {
      toast("Music search failed", "error");
    } finally {
      setSearchingMusic(false);
    }
  }, [musicQuery]);

  const pickMusic = useCallback((track: MusicTrack) => {
    setStoryboard((sb) => (sb ? { ...sb, music: track } : sb));
    toast(`Music set: ${track.title}`, "success");
  }, []);

  const searchAssets = useCallback(async () => {
    if (!assetQuery.trim()) return;
    setSearchingAssets(true);
    try {
      const resp = await fetch(`/api/news-video/assets?q=${encodeURIComponent(assetQuery)}&orientation=portrait`);
      const data = await resp.json();
      setAssetResults(data.results || []);
      if ((data.results || []).length === 0) toast("No assets found", "info");
    } catch {
      toast("Asset search failed", "error");
    } finally {
      setSearchingAssets(false);
    }
  }, [assetQuery]);

  const setSceneBackground = useCallback((asset: AssetSearchResult) => {
    setStoryboard((sb) => {
      if (!sb) return sb;
      const firstWithoutBg = sb.scenes.find((s) => !s.background);
      const targetId = firstWithoutBg?.id;
      if (!targetId) {
        toast("All scenes already have a background", "info");
        return sb;
      }
      return {
        ...sb,
        scenes: sb.scenes.map((s) => (s.id === targetId ? { ...s, background: { ...asset } } : s)),
      };
    });
    toast("Background set on next scene without one", "success");
  }, []);

  const handleRender = useCallback(async () => {
    if (!storyboard) return;
    if (!selectedVoice) {
      toast("Select a voice first", "error");
      return;
    }
    setBusy("Generating narration…");
    setLogs([]);
    try {
      await synthesizeAllScenes(storyboard, selectedVoice, speed, (i, total) =>
        setBusy(`Generating narration (${i}/${total})…`)
      );
      setBusy("Rendering video…");
      const blob = await renderNewsVideo(storyboard, {
        width: 1080,
        fps: storyboard.fps || 24,
        onProgress: (pct, stage) => {
          setProgress(pct);
          setBusy(stage === "rendering" ? `Rendering video ${pct}%` : "Finalizing…");
        },
        onLog: (m) => setLogs((prev) => [...prev.slice(-30), m]),
      });
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      setShowPreview(true);
      setProgress(null);
      toast("Video rendered!", "success");
    } catch (e) {
      console.error(e);
      toast(e instanceof Error ? e.message : "Render failed", "error");
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [storyboard, selectedVoice, speed]);

  const handleDownload = useCallback(() => {
    if (!previewUrl) return;
    const a = document.createElement("a");
    a.href = previewUrl;
    a.download = `${(storyboard?.title || "news-video").replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "news-video"}.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [previewUrl, storyboard]);

  const handleSave = useCallback(async () => {
    if (!previewUrl || !storyboard) return;
    try {
      const blob = await fetch(previewUrl).then((r) => r.blob());
      const form = new FormData();
      form.append("video", blob, "news-video.mp4");
      form.append("title", storyboard.title || "News Video");
      form.append("storyboard", JSON.stringify(storyboard));
      const resp = await fetch("/api/news-video/jobs", { method: "POST", body: form });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Save failed");
      toast("Saved to your library", "success");
      loadHistory();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Save failed", "error");
    }
  }, [previewUrl, storyboard, loadHistory]);

  const stopPreview = useCallback(() => {
    if (previewAnimRef.current) cancelAnimationFrame(previewAnimRef.current);
    previewAnimRef.current = null;
  }, []);

  useEffect(() => () => stopPreview(), [stopPreview]);

  const playPreview = useCallback(() => {
    if (!storyboard || !previewRef.current) return;
    stopPreview();
    const canvas = previewRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const fps = storyboard.fps || 24;
    let sceneIdx = 0;
    let sceneFrame = 0;
    let last = performance.now();

    // Load avatar video if present
    let avatarVideo: HTMLVideoElement | null = null;
    if (storyboard.avatar?.videoUrl) {
      avatarVideo = document.createElement("video");
      avatarVideo.crossOrigin = "anonymous";
      avatarVideo.src = storyboard.avatar.videoUrl;
      avatarVideo.muted = true;
      avatarVideo.playsInline = true;
      avatarVideo.loop = true;
      avatarVideo.preload = "auto";
      avatarVideo.play().catch(() => {});
    }

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const framesToAdvance = Math.max(1, Math.round(dt * fps));
      for (let i = 0; i < framesToAdvance; i++) {
        const scene = storyboard.scenes[sceneIdx];
        const sceneFrames = Math.round(scene.duration * fps);
        drawFrame(ctx, {
          storyboard,
          scene,
          sceneIndex: sceneIdx,
          totalScenes: storyboard.scenes.length,
          frame: sceneFrame,
          fps,
          width: canvas.width,
          height: canvas.height,
          avatarImage: avatarImage ? loadPreviewImage(avatarImage) : null,
          avatarVideo,
          avatarVideoChromaKey: !!storyboard.avatar?.chromaKey,
        });
        sceneFrame++;
        if (sceneFrame >= sceneFrames) {
          sceneFrame = 0;
          sceneIdx++;
          if (sceneIdx >= storyboard.scenes.length) {
            sceneIdx = 0;
          }
        }
      }
      previewAnimRef.current = requestAnimationFrame(tick);
    };
    previewAnimRef.current = requestAnimationFrame(tick);
  }, [storyboard, stopPreview, avatarImage]);

  const totalDuration = storyboard ? totalStoryboardDuration(storyboard) : 0;

  if (!storyboard || !selectedTemplate) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <TemplateGallery selectedId={selectedTemplate?.id || null} onSelect={handlePickTemplate} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={backToTemplates} aria-label="Back to templates">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h2 className="text-lg font-semibold text-foreground">{selectedTemplate.label}</h2>
            <p className="text-sm text-muted-foreground">
              {storyboard.scenes.length} scenes · ~{Math.round(totalDuration)}s · 9:16
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleRender} loading={busy !== null} variant="accent">
            {busy === null && <Clapperboard className="h-4 w-4" />}
            {busy || "Generate Video"}
          </Button>
          {previewUrl && (
            <>
              <Button variant="outline" onClick={handleDownload}>
                <Download className="h-4 w-4" /> Download
              </Button>
              <Button variant="outline" onClick={handleSave}>
                <Film className="h-4 w-4" /> Save
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Left: editing */}
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <Label className="text-sm font-semibold text-foreground">Storyboard title</Label>
            </div>
            <Input
              value={storyboard.title || ""}
              onChange={(e) => updateStoryboard({ ...storyboard, title: e.target.value })}
              className="mb-4"
            />
            <SceneList storyboard={storyboard} onChange={updateStoryboard} />
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <Label className="text-sm font-semibold text-foreground">Background visuals</Label>
            </div>
            <div className="flex gap-2">
              <Input
                value={assetQuery}
                onChange={(e) => setAssetQuery(e.target.value)}
                placeholder="Search stock visuals…"
                onKeyDown={(e) => e.key === "Enter" && searchAssets()}
              />
              <Button variant="outline" size="icon" onClick={searchAssets} loading={searchingAssets} aria-label="Search assets">
                <Search className="h-4 w-4" />
              </Button>
            </div>
            {assetResults.length > 0 && (
              <>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {assetResults.slice(0, 8).map((r, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSceneBackground(r)}
                      className="group relative aspect-square overflow-hidden rounded-lg border border-border"
                      title={r.attribution}
                    >
                      {r.previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.previewUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-muted text-muted-foreground">
                          {r.kind === "video" ? <Video className="h-6 w-6" /> : <ImageIcon className="h-6 w-6" />}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[10px] text-muted-foreground">
                  Click a visual to set it as the background of the first scene without one.
                </p>
              </>
            )}
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <Label className="text-sm font-semibold text-foreground">Background music</Label>
              {storyboard.music && (
                <button
                  type="button"
                  className="text-xs text-muted-foreground hover:text-destructive"
                  onClick={() => updateStoryboard({ ...storyboard, music: undefined })}
                >
                  Remove ({storyboard.music.title})
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <Input
                value={musicQuery}
                onChange={(e) => setMusicQuery(e.target.value)}
                placeholder="e.g. news, ambient, upbeat"
                onKeyDown={(e) => e.key === "Enter" && searchMusic()}
              />
              <Button variant="outline" size="icon" onClick={searchMusic} loading={searchingMusic} aria-label="Search music">
                <Music className="h-4 w-4" />
              </Button>
            </div>
            {musicTracks.length > 0 && (
              <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
                {musicTracks.slice(0, 8).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => pickMusic(t)}
                    className={
                      storyboard.music?.id === t.id
                        ? "flex w-full items-center gap-2 rounded-lg border border-accent bg-accent/10 px-3 py-2 text-left text-sm"
                        : "flex w-full items-center gap-2 rounded-lg border border-border px-3 py-2 text-left text-sm hover:bg-muted"
                    }
                  >
                    <Music className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{t.title}</span>
                    {t.creator && <span className="ml-auto text-xs text-muted-foreground">{t.creator}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: settings + preview */}
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-5">
            <Label className="mb-4 block text-sm font-semibold text-foreground">Avatar & Voice</Label>
            <AvatarSettings storyboard={storyboard} onChange={updateStoryboard} avatarImage={avatarImage} />
            <div className="mt-4 space-y-4 border-t border-border pt-4">
              <div>
                <Label className="mb-1 block text-xs text-muted-foreground">Narration voice</Label>
                <Select value={selectedVoice} onChange={(e) => setSelectedVoice(e.target.value)}>
                  {voices.length === 0 && <option value="">No voices available</option>}
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                      {v.isCloned ? " (cloned)" : ""}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label className="mb-1 block text-xs text-muted-foreground">Speed: {speed.toFixed(2)}x</Label>
                <Slider min={0.7} max={1.3} step={0.05} value={speed} onValueChange={setSpeed} />
              </div>
              <div>
                <Label className="mb-1 block text-xs text-muted-foreground">Theme</Label>
                <Select
                  value={storyboard.theme}
                  onChange={(e) =>
                    updateStoryboard({ ...storyboard, theme: e.target.value as Storyboard["theme"] })
                  }
                >
                  {THEME_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-4">
            <div className="mb-2 flex items-center justify-between">
              <Label className="text-xs font-semibold text-foreground">Live preview</Label>
              <div className="flex items-center gap-1">
                <button type="button" className="rounded p-1 hover:bg-muted" onClick={playPreview} aria-label="Play preview">
                  <Video className="h-4 w-4" />
                </button>
                <button type="button" className="rounded p-1 hover:bg-muted" onClick={stopPreview} aria-label="Stop preview">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="mx-auto aspect-[9/16] max-h-[420px] overflow-hidden rounded-xl border border-border bg-black">
              <canvas ref={previewRef} width={270} height={480} className="h-full w-full" />
            </div>
            {previewUrl && (
              <button
                type="button"
                className="mt-2 w-full rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted"
                onClick={() => setShowPreview((s) => !s)}
              >
                {showPreview ? "Hide" : "Show"} rendered video
              </button>
            )}
            {showPreview && previewUrl && (
              <video src={previewUrl} controls className="mt-2 aspect-[9/16] w-full rounded-xl border border-border bg-black" />
            )}
          </div>

          {(busy || progress !== null) && (
            <div className="glass-card rounded-2xl p-4">
              {progress !== null && (
                <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{busy}</span>
                  <span>{progress}%</span>
                </div>
              )}
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-accent transition-all duration-200" style={{ width: `${progress ?? 0}%` }} />
              </div>
            </div>
          )}

          {logs.length > 0 && (
            <details className="glass-card rounded-2xl p-4">
              <summary className="cursor-pointer text-xs text-muted-foreground">Render logs</summary>
              <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-muted p-2 text-xs text-muted-foreground">
                {logs.join("\n")}
              </pre>
            </details>
          )}

          <div className="glass-card rounded-2xl p-4">
            <h4 className="mb-2 text-xs font-semibold text-foreground">Saved videos</h4>
            {history.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nothing saved yet.</p>
            ) : (
              <div className="space-y-2">
                {history.map((j) => (
                  <div key={j.id} className="flex items-center gap-2 rounded-lg border border-border p-2">
                    <Film className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-foreground">{j.title}</p>
                      <p className="text-[10px] text-muted-foreground">{new Date(j.createdAt).toLocaleString()}</p>
                    </div>
                    <a href={j.outputUrl} target="_blank" rel="noreferrer" className="rounded p-1 text-muted-foreground hover:text-foreground">
                      <Download className="h-4 w-4" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

let imageCache: HTMLImageElement | null = null;
function loadPreviewImage(dataUrl: string): HTMLImageElement | null {
  if (imageCache && imageCache.src === dataUrl) return imageCache;
  const img = new Image();
  img.src = dataUrl;
  imageCache = img;
  return img;
}