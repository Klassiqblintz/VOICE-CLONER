"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Clapperboard,
  Download,
  Film,
  Image as ImageIcon,
  Link2,
  Music,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Video,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import { drawFrame } from "@/lib/news-video/draw";
import { renderNewsVideo } from "@/lib/news-video/renderer";
import { synthesizeAllScenes, fetchVoices } from "@/lib/news-video/audio";
import {
  uid,
  totalStoryboardDuration,
  type Storyboard,
  type Scene,
  type Voice,
  type AssetSearchResult,
  type MusicTrack,
} from "@/lib/news-video/types";

const THEME_OPTIONS = [
  { value: "news-mono", label: "News Mono", swatch: "#0a0a0a" },
  { value: "tech-blue", label: "Tech Blue", swatch: "#38bdf8" },
  { value: "finance-gold", label: "Finance Gold", swatch: "#fbbf24" },
  { value: "warning-red", label: "Warning Red", swatch: "#f87171" },
  { value: "creator-purple", label: "Creator Purple", swatch: "#a78bfa" },
] as const;

const SCENE_TYPE_LABELS: Record<Scene["type"], string> = {
  hook: "Hook",
  "stat-hero": "Stat Hero",
  "feature-list": "Feature List",
  quote: "Quote",
  outro: "Outro",
};

export function NewsVideoEditor() {
  const [input, setInput] = useState("");
  const [inputMode, setInputMode] = useState<"url" | "rss" | "text">("url");
  const [generating, setGenerating] = useState(false);
  const [storyboard, setStoryboard] = useState<Storyboard | null>(null);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>("");
  const [musicQuery, setMusicQuery] = useState("");
  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([]);
  const [searchingMusic, setSearchingMusic] = useState(false);
  const [assetQuery, setAssetQuery] = useState("");
  const [assetResults, setAssetResults] = useState<AssetSearchResult[]>([]);
  const [searchingAssets, setSearchingAssets] = useState(false);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [history, setHistory] = useState<Array<{ id: string; title: string; outputUrl: string; createdAt: string }>>([]);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const previewAnimRef = useRef<number | null>(null);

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

  const handleGenerate = useCallback(async () => {
    if (!input.trim()) {
      toast("Enter a URL, RSS feed, or paste text", "error");
      return;
    }
    setGenerating(true);
    setLogs([]);
    try {
      const resp = await fetch("/api/news-video/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          inputMode === "text" ? { text: input } : inputMode === "rss" ? { rssUrl: input } : { url: input }
        ),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Generation failed");
      const sb: Storyboard = data.storyboard;
      setStoryboard(sb);
      setActiveSceneId(sb.scenes[0]?.id || null);
      setPreviewUrl(null);
      toast("Storyboard generated", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Generation failed", "error");
    } finally {
      setGenerating(false);
    }
  }, [input, inputMode]);

  const updateScene = useCallback((id: string, patch: Partial<Scene>) => {
    setStoryboard((sb) => {
      if (!sb) return sb;
      return {
        ...sb,
        scenes: sb.scenes.map((s) => (s.id === id ? ({ ...s, ...patch } as Scene) : s)),
      };
    });
  }, []);

  const removeScene = useCallback((id: string) => {
    setStoryboard((sb) => {
      if (!sb) return sb;
      const scenes = sb.scenes.filter((s) => s.id !== id);
      return { ...sb, scenes, totalDuration: totalStoryboardDuration({ ...sb, scenes }) };
    });
  }, []);

  const duplicateScene = useCallback((id: string) => {
    setStoryboard((sb) => {
      if (!sb) return sb;
      const idx = sb.scenes.findIndex((s) => s.id === id);
      if (idx < 0) return sb;
      const copy: Scene = { ...sb.scenes[idx], id: uid() };
      const scenes = [...sb.scenes];
      scenes.splice(idx + 1, 0, copy);
      return { ...sb, scenes, totalDuration: totalStoryboardDuration({ ...sb, scenes }) };
    });
  }, []);

  const moveScene = useCallback((id: string, dir: -1 | 1) => {
    setStoryboard((sb) => {
      if (!sb) return sb;
      const idx = sb.scenes.findIndex((s) => s.id === id);
      const newIdx = idx + dir;
      if (idx < 0 || newIdx < 0 || newIdx >= sb.scenes.length) return sb;
      const scenes = [...sb.scenes];
      const [moved] = scenes.splice(idx, 1);
      scenes.splice(newIdx, 0, moved);
      return { ...sb, scenes };
    });
  }, []);

  const setBackground = useCallback((sceneId: string, asset: AssetSearchResult) => {
    updateScene(sceneId, { background: { ...asset } });
    toast("Background set", "success");
  }, [updateScene]);

  const searchAssets = useCallback(async () => {
    if (!assetQuery.trim() || !activeSceneId) return;
    setSearchingAssets(true);
    try {
      const resp = await fetch(
        `/api/news-video/assets?q=${encodeURIComponent(assetQuery)}&orientation=portrait`
      );
      const data = await resp.json();
      setAssetResults(data.results || []);
      if ((data.results || []).length === 0) toast("No assets found", "info");
    } catch {
      toast("Asset search failed", "error");
    } finally {
      setSearchingAssets(false);
    }
  }, [assetQuery, activeSceneId]);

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

  const handleTtsAndRender = useCallback(async () => {
    if (!storyboard) return;
    if (!selectedVoice) {
      toast("Select a voice first", "error");
      return;
    }
    setBusy("Generating narration…");
    setLogs([]);
    try {
      await synthesizeAllScenes(
        storyboard,
        selectedVoice,
        speed,
        (i, total) => setBusy(`Generating narration (${i}/${total})…`)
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
  }, [storyboard, stopPreview]);

  const totalDuration = storyboard ? totalStoryboardDuration(storyboard) : 0;

  return (
    <div className="space-y-6">
      {/* Input section */}
      <div className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2">
          <Clapperboard className="h-5 w-5 text-accent" />
          <h2 className="text-lg font-semibold text-foreground">News Video Generator</h2>
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          {(
            [
              { value: "url", label: "Article URL", icon: Link2 },
              { value: "rss", label: "RSS Feed", icon: RssIcon },
              { value: "text", label: "Paste Text", icon: FileTextIcon },
            ] as const
          ).map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setInputMode(m.value)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                inputMode === m.value
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border text-muted-foreground hover:bg-muted"
              )}
            >
              <m.icon className="h-4 w-4" />
              {m.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          {inputMode === "text" ? (
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste a news article, press release, or any text…"
              className="min-h-[80px] flex-1"
            />
          ) : (
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={inputMode === "rss" ? "https://example.com/rss.xml" : "https://example.com/article"}
              className="flex-1"
            />
          )}
          <Button onClick={handleGenerate} loading={generating} className="sm:w-auto">
            {!generating && <Wand2 className="h-4 w-4" />}
            {generating ? "Generating…" : "Generate Storyboard"}
          </Button>
        </div>
      </div>

      {storyboard && (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          {/* Left: editor */}
          <div className="space-y-6">
            <div className="glass-card rounded-2xl p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-foreground">{storyboard.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {storyboard.scenes.length} scenes · ~{Math.round(totalDuration)}s · {storyboard.aspectRatio}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Select value={storyboard.theme} onChange={(e) => setStoryboard({ ...storyboard, theme: e.target.value as Storyboard["theme"] })}>
                    {THEME_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="space-y-3">
                {storyboard.scenes.map((scene, i) => (
                  <div
                    key={scene.id}
                    className={cn(
                      "rounded-xl border p-4 transition-colors",
                      activeSceneId === scene.id ? "border-accent bg-accent/5" : "border-border"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        className="flex items-center gap-2 font-medium text-foreground"
                        onClick={() => setActiveSceneId(scene.id)}
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                          {i + 1}
                        </span>
                        <span>{SCENE_TYPE_LABELS[scene.type]}</span>
                        <span className="text-xs text-muted-foreground">({scene.duration}s)</span>
                      </button>
                      <div className="flex items-center gap-1">
                        <button type="button" className="p-1 rounded hover:bg-muted" onClick={() => moveScene(scene.id, -1)} disabled={i === 0} aria-label="Move up">
                          <ArrowLeft className="h-4 w-4" />
                        </button>
                        <button type="button" className="p-1 rounded hover:bg-muted" onClick={() => moveScene(scene.id, 1)} disabled={i === storyboard.scenes.length - 1} aria-label="Move down">
                          <ArrowRight className="h-4 w-4" />
                        </button>
                        <button type="button" className="p-1 rounded hover:bg-muted" onClick={() => duplicateScene(scene.id)} aria-label="Duplicate">
                          <Plus className="h-4 w-4" />
                        </button>
                        <button type="button" className="p-1 rounded hover:bg-destructive/10 text-destructive" onClick={() => removeScene(scene.id)} aria-label="Remove">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label className="mb-1 block text-xs">Headline</Label>
                        <Input
                          value={scene.headline || ""}
                          onChange={(e) => updateScene(scene.id, { headline: e.target.value })}
                        />
                      </div>
                      <div>
                        <Label className="mb-1 block text-xs">Duration (s)</Label>
                        <Slider
                          min={2}
                          max={15}
                          step={1}
                          value={scene.duration}
                          onValueChange={(v) => updateScene(scene.id, { duration: v })}
                        />
                      </div>
                    </div>

                    <div className="mt-3">
                      <Label className="mb-1 block text-xs">Narration (voiceover)</Label>
                      <Textarea
                        value={scene.voice?.text || ""}
                        onChange={(e) =>
                          updateScene(scene.id, { voice: { ...scene.voice, text: e.target.value, duration: scene.duration } })
                        }
                        className="min-h-[60px] text-sm"
                      />
                    </div>

                    {scene.background ? (
                      <div className="mt-3 flex items-center gap-2 rounded-lg bg-muted/50 p-2">
                        <ImageIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate text-xs text-muted-foreground">
                          {scene.background.kind === "video" ? "Video" : "Image"} background
                        </span>
                        <button
                          type="button"
                          className="ml-auto rounded p-1 text-muted-foreground hover:text-destructive"
                          onClick={() => updateScene(scene.id, { background: undefined })}
                          aria-label="Remove background"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Select a background using the asset browser (right panel).
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Voice + music + render */}
            <div className="glass-card rounded-2xl p-6">
              <div className="mb-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <Label className="mb-1 block text-xs">Voice</Label>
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
                  <Label className="mb-1 block text-xs">Speed</Label>
                  <div className="flex items-center gap-3">
                    <Slider min={0.7} max={1.3} step={0.05} value={speed} onValueChange={setSpeed} />
                    <span className="w-12 text-right text-sm tabular-nums text-muted-foreground">{speed.toFixed(2)}x</span>
                  </div>
                </div>
              </div>

              <div className="mb-4">
                <Label className="mb-1 block text-xs">Background music (Internet Archive)</Label>
                <div className="flex gap-2">
                  <Input
                    value={musicQuery}
                    onChange={(e) => setMusicQuery(e.target.value)}
                    placeholder="e.g. news, ambient, upbeat"
                    onKeyDown={(e) => e.key === "Enter" && searchMusic()}
                  />
                  <Button variant="outline" onClick={searchMusic} loading={searchingMusic} size="icon" aria-label="Search music">
                    <Search className="h-4 w-4" />
                  </Button>
                </div>
                {musicTracks.length > 0 && (
                  <div className="mt-2 max-h-40 overflow-y-auto space-y-1">
                    {musicTracks.slice(0, 8).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => pickMusic(t)}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm",
                          storyboard.music?.id === t.id ? "border-accent bg-accent/10" : "border-border hover:bg-muted"
                        )}
                      >
                        <Music className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{t.title}</span>
                        {t.creator && <span className="ml-auto text-xs text-muted-foreground">{t.creator}</span>}
                      </button>
                    ))}
                  </div>
                )}
                {storyboard.music && (
                  <p className="mt-2 text-xs text-accent">
                    Music: {storyboard.music.title}
                    <button type="button" className="ml-2 text-muted-foreground hover:text-destructive" onClick={() => setStoryboard({ ...storyboard, music: undefined })}>
                      remove
                    </button>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={handleTtsAndRender} loading={busy !== null} variant="accent">
                  {busy === null && <Clapperboard className="h-4 w-4" />}
                  {busy || "Generate Video"}
                </Button>
                <Button variant="outline" onClick={playPreview} disabled={!storyboard}>
                  <Video className="h-4 w-4" /> Preview
                </Button>
                {previewUrl && (
                  <>
                    <Button variant="outline" onClick={handleDownload}>
                      <Download className="h-4 w-4" /> Download
                    </Button>
                    <Button variant="outline" onClick={handleSave}>
                      <RefreshCw className="h-4 w-4" /> Save
                    </Button>
                  </>
                )}
              </div>

              {(busy || progress !== null) && (
                <div className="mt-4">
                  {progress !== null && (
                    <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                      <span>{busy}</span>
                      <span>{progress}%</span>
                    </div>
                  )}
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-accent transition-all duration-200"
                      style={{ width: `${progress ?? 0}%` }}
                    />
                  </div>
                </div>
              )}

              {logs.length > 0 && (
                <details className="mt-4">
                  <summary className="cursor-pointer text-xs text-muted-foreground">Render logs</summary>
                  <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-muted p-2 text-xs text-muted-foreground">
                    {logs.join("\n")}
                  </pre>
                </details>
              )}
            </div>
          </div>

          {/* Right: asset browser + preview + history */}
          <div className="space-y-6">
            <div className="glass-card rounded-2xl p-4">
              <Label className="mb-1 block text-xs">Background assets</Label>
              <div className="flex gap-2">
                <Input
                  value={assetQuery}
                  onChange={(e) => setAssetQuery(e.target.value)}
                  placeholder="Search for visuals…"
                  onKeyDown={(e) => e.key === "Enter" && searchAssets()}
                />
                <Button variant="outline" size="icon" onClick={searchAssets} loading={searchingAssets} aria-label="Search assets">
                  <Search className="h-4 w-4" />
                </Button>
              </div>
              {assetResults.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {assetResults.slice(0, 12).map((r, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => activeSceneId && setBackground(activeSceneId, r)}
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
                      <span className="absolute bottom-1 right-1 rounded bg-black/60 p-0.5">
                        {r.kind === "video" ? <Video className="h-3 w-3 text-white" /> : <ImageIcon className="h-3 w-3 text-white" />}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {assetResults.length > 0 && (
                <p className="mt-2 text-[10px] text-muted-foreground">
                  Click a thumbnail to set it as the background for the selected scene.
                </p>
              )}
            </div>

            <div className="glass-card rounded-2xl p-4">
              <div className="mb-2 flex items-center justify-between">
                <Label className="text-xs">Preview</Label>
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
              <button
                type="button"
                className="mt-2 w-full rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted"
                onClick={() => setShowPreview((s) => !s)}
              >
                {showPreview ? "Hide" : "Show"} rendered video
              </button>
              {showPreview && previewUrl && (
                <video src={previewUrl} controls className="mt-2 aspect-[9/16] w-full rounded-xl border border-border bg-black" />
              )}
            </div>

            <div className="glass-card rounded-2xl p-4">
              <h4 className="mb-2 text-xs font-semibold text-muted-foreground">Saved videos</h4>
              {history.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nothing saved yet.</p>
              ) : (
                <div className="space-y-2">
                  {history.map((j) => (
                    <div key={j.id} className="flex items-center gap-2 rounded-lg border border-border p-2">
                      <Film className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-foreground">{j.title}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {new Date(j.createdAt).toLocaleString()}
                        </p>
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
      )}
    </div>
  );
}

function RssIcon(props: React.ComponentProps<typeof Music>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" {...props}>
      <path d="M4 11a9 9 0 0 1 9 9" />
      <path d="M4 4a16 16 0 0 1 16 16" />
      <circle cx="5" cy="19" r="1" />
    </svg>
  );
}

function FileTextIcon(props: React.ComponentProps<typeof Music>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" {...props}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
      <path d="M10 9H8" />
    </svg>
  );
}