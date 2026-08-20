"use client";

import { useRef, useState } from "react";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { uid, type Scene, type SceneTemplate, type Storyboard } from "@/lib/news-video/types";

const TYPE_LABELS: Record<SceneTemplate, string> = {
  hook: "Hook / Opener",
  "stat-hero": "Stat Hero",
  "feature-list": "Feature List",
  quote: "Quote",
  outro: "Outro / CTA",
};

const ICON_OPTIONS = [
  "zap",
  "globe",
  "shield",
  "clock",
  "trending-up",
  "users",
  "database",
  "alert-triangle",
  "check",
  "x",
  "dollar-sign",
  "percent",
  "sparkles",
  "cpu",
  "phone",
  "money",
  "heart",
  "star",
  "sun",
  "cloud",
];

type LooseScene = Scene & Record<string, unknown>;

const asLoose = (s: Scene): LooseScene => s as LooseScene;

interface StatRow {
  big: string;
  label: string;
  accent?: boolean;
}

interface FeatureRow {
  icon: string;
  text: string;
}

export function SceneList({
  storyboard,
  onChange,
}: {
  storyboard: Storyboard;
  onChange: (sb: Storyboard) => void;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const dragIdRef = useRef<string | null>(null);

  const updateScene = (id: string, patch: Partial<Scene>) => {
    onChange({
      ...storyboard,
      scenes: storyboard.scenes.map((s) => (s.id === id ? ({ ...s, ...patch } as Scene) : s)),
    });
  };

  const addScene = () => {
    const scene: Scene = {
      id: uid(),
      type: "feature-list",
      duration: 6,
      headline: "New Point",
      features: [{ icon: "check", text: "Your point here" }],
      voice: { text: "Add your narration for this scene.", duration: 6 },
    };
    onChange({ ...storyboard, scenes: [...storyboard.scenes, scene] });
  };

  const removeScene = (id: string) => {
    onChange({ ...storyboard, scenes: storyboard.scenes.filter((s) => s.id !== id) });
  };

  const changeType = (id: string, type: SceneTemplate) => {
    const existing = storyboard.scenes.find((s) => s.id === id)!;
    const loose = asLoose(existing);
    const base = {
      id,
      type,
      duration: existing.duration,
      headline: existing.headline,
      voice: existing.voice,
      background: existing.background,
    };
    let next: Scene;
    switch (type) {
      case "hook":
        next = { ...base, type, kicker: typeof loose.kicker === "string" ? loose.kicker : "News" } as Scene;
        break;
      case "stat-hero":
        next = {
          ...base,
          type,
          stats:
            Array.isArray(loose.stats) && loose.stats.length > 0
              ? (loose.stats as unknown as StatRow[])
              : [{ big: "100", label: "Your stat" }],
        } as Scene;
        break;
      case "feature-list":
        next = {
          ...base,
          type,
          features:
            Array.isArray(loose.features) && loose.features.length > 0
              ? (loose.features as unknown as FeatureRow[])
              : [{ icon: "check", text: "Your point" }],
        } as Scene;
        break;
      case "quote":
        next = {
          ...base,
          type,
          quote:
            loose.quote && typeof loose.quote === "object"
              ? (loose.quote as unknown as { text: string; author: string })
              : { text: "Your quote here", author: "Source" },
        } as Scene;
        break;
      case "outro":
        next = {
          ...base,
          type,
          cta: typeof loose.cta === "string" ? loose.cta : "Follow for more",
          channelName: typeof loose.channelName === "string" ? loose.channelName : "Klassiq News",
        } as Scene;
        break;
    }
    updateScene(id, next as Partial<Scene>);
  };

  const handleDrop = (targetIndex: number) => {
    if (dragIdRef.current === null) return;
    const from = storyboard.scenes.findIndex((s) => s.id === dragIdRef.current);
    if (from === -1 || from === targetIndex) {
      setDragIndex(null);
      setOverIndex(null);
      dragIdRef.current = null;
      return;
    }
    const scenes = [...storyboard.scenes];
    const [moved] = scenes.splice(from, 1);
    scenes.splice(targetIndex, 0, moved);
    onChange({ ...storyboard, scenes });
    setDragIndex(null);
    setOverIndex(null);
    dragIdRef.current = null;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Scenes ({storyboard.scenes.length})</h3>
        <button
          type="button"
          onClick={addScene}
          className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-medium text-foreground hover:bg-muted"
        >
          <Plus className="h-3 w-3" /> Add scene
        </button>
      </div>

      {storyboard.scenes.map((scene, i) => (
        <div
          key={scene.id}
          draggable
          onDragStart={() => {
            dragIdRef.current = scene.id;
            setDragIndex(i);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setOverIndex(i);
          }}
          onDrop={(e) => {
            e.preventDefault();
            handleDrop(i);
          }}
          onDragEnd={() => {
            setDragIndex(null);
            setOverIndex(null);
            dragIdRef.current = null;
          }}
          className={cn(
            "rounded-xl border bg-card/60 p-4 transition-colors",
            dragIndex === i ? "opacity-40" : "opacity-100",
            overIndex === i && dragIndex !== null && dragIndex !== i
              ? "border-accent ring-2 ring-accent/30"
              : "border-border"
          )}
        >
          <div className="mb-3 flex items-center gap-2">
            <GripVertical className="h-4 w-4 cursor-grab text-muted-foreground" />
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground">
              {i + 1}
            </span>
            <select
              value={scene.type}
              onChange={(e) => changeType(scene.id, e.target.value as SceneTemplate)}
              className="rounded-lg border border-border bg-card px-2 py-1 text-xs font-medium text-foreground"
            >
              {(Object.keys(TYPE_LABELS) as SceneTemplate[]).map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs tabular-nums text-muted-foreground">{scene.duration}s</span>
              <button
                type="button"
                onClick={() => removeScene(scene.id)}
                disabled={storyboard.scenes.length <= 2}
                className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                aria-label="Remove scene"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <SceneFields scene={scene} onChange={(patch) => updateScene(scene.id, patch)} />
        </div>
      ))}
    </div>
  );
}

interface StatRow {
  big: string;
  label: string;
  accent?: boolean;
}

interface FeatureRow {
  icon: string;
  text: string;
}

function SceneFields({ scene, onChange }: { scene: Scene; onChange: (patch: Partial<Scene>) => void }) {
  const loose = asLoose(scene);

  const setStats = (stats: StatRow[]) => {
    onChange({ stats } as Partial<Scene>);
  };
  const setFeatures = (features: FeatureRow[]) => {
    onChange({ features } as Partial<Scene>);
  };
  const setQuote = (quote: { text: string; author: string }) => {
    onChange({ quote } as Partial<Scene>);
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="mb-1 block text-xs text-muted-foreground">Headline / Title</Label>
          <Input
            value={scene.headline || ""}
            onChange={(e) => onChange({ headline: e.target.value })}
            placeholder="On-screen headline"
          />
        </div>
        <div>
          <Label className="mb-1 block text-xs text-muted-foreground">Duration: {scene.duration}s</Label>
          <Slider
            min={2}
            max={15}
            step={1}
            value={scene.duration}
            onValueChange={(v) => onChange({ duration: v })}
          />
        </div>
      </div>

      {scene.type === "hook" && (
        <div>
          <Label className="mb-1 block text-xs text-muted-foreground">Kicker label (small top tag)</Label>
          <Input
            value={typeof loose.kicker === "string" ? loose.kicker : ""}
            onChange={(e) => onChange({ kicker: e.target.value } as Partial<Scene>)}
            placeholder="Breaking News"
          />
        </div>
      )}

      {scene.type === "stat-hero" && (
        <div className="space-y-2">
          <Label className="block text-xs text-muted-foreground">Stats (up to 4)</Label>
          {Array.isArray(loose.stats) &&
            (loose.stats as StatRow[]).map((s, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_2fr] gap-2">
                <Input
                  value={s.big}
                  onChange={(e) => {
                    const stats = [...(loose.stats as StatRow[])];
                    stats[idx] = { ...stats[idx], big: e.target.value };
                    setStats(stats);
                  }}
                  placeholder="Big number"
                />
                <Input
                  value={s.label}
                  onChange={(e) => {
                    const stats = [...(loose.stats as StatRow[])];
                    stats[idx] = { ...stats[idx], label: e.target.value };
                    setStats(stats);
                  }}
                  placeholder="Label"
                />
              </div>
            ))}
        </div>
      )}

      {scene.type === "feature-list" && (
        <div className="space-y-2">
          <Label className="block text-xs text-muted-foreground">Bullet points</Label>
          {Array.isArray(loose.features) &&
            (loose.features as FeatureRow[]).map((f, idx) => (
              <div key={idx} className="grid grid-cols-[110px_1fr] gap-2">
                <select
                  value={f.icon}
                  onChange={(e) => {
                    const features = [...(loose.features as FeatureRow[])];
                    features[idx] = { ...features[idx], icon: e.target.value };
                    setFeatures(features);
                  }}
                  className="rounded-lg border border-border bg-card px-2 py-1 text-xs text-foreground"
                >
                  {ICON_OPTIONS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>
                <Input
                  value={f.text}
                  onChange={(e) => {
                    const features = [...(loose.features as FeatureRow[])];
                    features[idx] = { ...features[idx], text: e.target.value };
                    setFeatures(features);
                  }}
                  placeholder="Bullet text"
                />
              </div>
            ))}
        </div>
      )}

      {scene.type === "quote" && (
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <div>
            <Label className="mb-1 block text-xs text-muted-foreground">Quote</Label>
            <Textarea
              value={loose.quote && typeof loose.quote === "object" ? (loose.quote as { text: string }).text || "" : ""}
              onChange={(e) =>
                setQuote({ ...(loose.quote as { text: string; author: string }), text: e.target.value })
              }
              className="min-h-[60px] text-sm"
            />
          </div>
          <div>
            <Label className="mb-1 block text-xs text-muted-foreground">Author</Label>
            <Input
              value={loose.quote && typeof loose.quote === "object" ? (loose.quote as { author: string }).author || "" : ""}
              onChange={(e) =>
                setQuote({ ...(loose.quote as { text: string; author: string }), author: e.target.value })
              }
            />
          </div>
        </div>
      )}

      {scene.type === "outro" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label className="mb-1 block text-xs text-muted-foreground">Call to action</Label>
            <Input
              value={typeof loose.cta === "string" ? loose.cta : ""}
              onChange={(e) => onChange({ cta: e.target.value } as Partial<Scene>)}
            />
          </div>
          <div>
            <Label className="mb-1 block text-xs text-muted-foreground">Channel name</Label>
            <Input
              value={typeof loose.channelName === "string" ? loose.channelName : ""}
              onChange={(e) => onChange({ channelName: e.target.value } as Partial<Scene>)}
            />
          </div>
        </div>
      )}

      <div>
        <Label className="mb-1 block text-xs text-muted-foreground">Narration (voiceover text)</Label>
        <Textarea
          value={scene.voice?.text || ""}
          onChange={(e) =>
            onChange({ voice: { ...scene.voice, text: e.target.value, duration: scene.duration } })
          }
          className="min-h-[54px] text-sm"
          placeholder="What the avatar says in this scene…"
        />
      </div>
    </div>
  );
}