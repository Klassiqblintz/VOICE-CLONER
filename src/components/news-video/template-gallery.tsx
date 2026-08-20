"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Video, Zap } from "lucide-react";
import { drawFrame } from "@/lib/news-video/draw";
import { makeStoryboardFromTemplate, NEWS_TEMPLATES, type NewsTemplate } from "@/lib/news-video/templates";
import { cn } from "@/lib/utils";

function TemplatePreview({ template }: { template: NewsTemplate }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [avatarVideo, setAvatarVideo] = useState<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (template.avatarVideoUrl) {
      const video = document.createElement("video");
      video.crossOrigin = "anonymous";
      video.src = template.avatarVideoUrl;
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      video.onloadeddata = () => {
        setAvatarVideo(video);
        setVideoReady(true);
        video.play().catch(() => {});
      };
      video.onerror = () => setVideoReady(true);
    } else {
      setTimeout(() => setVideoReady(true), 0);
    }
  }, [template]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !videoReady) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sb = makeStoryboardFromTemplate(template);
    let frame = 0;
    const fps = 24;
    let last = performance.now();

    const tick = (now: number) => {
      const diff = (now - last) / 1000;
      last = now;
      void diff;
      const sceneIndex = Math.floor(frame / (sb.scenes[0].duration * fps)) % sb.scenes.length;
      const scene = sb.scenes[sceneIndex];
      drawFrame(ctx, {
        storyboard: sb,
        scene,
        sceneIndex,
        totalScenes: sb.scenes.length,
        frame: frame % Math.round(scene.duration * fps),
        fps,
        width: canvas.width,
        height: canvas.height,
        avatarVideo,
        avatarVideoChromaKey: template.avatarChromaKey,
      });
      frame++;
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [template, videoReady, avatarVideo]);

  return (
    <div className="pointer-events-none relative aspect-[9/16] overflow-hidden rounded-lg bg-black">
      <canvas ref={ref} width={180} height={320} className="h-full w-full" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 pt-6">
        <p className="text-[10px] font-bold uppercase tracking-wide text-white">{template.label}</p>
        <p className="text-[9px] text-white/60 line-clamp-1">{template.description}</p>
      </div>
      {template.avatarChromaKey && (
        <div className="absolute left-1 top-1 flex gap-1">
          <span className="px-1.5 py-0.5 text-[8px] font-bold bg-green-500 text-white rounded">CHROMA</span>
        </div>
      )}
    </div>
  );
}

export function TemplateGallery({
  selectedId,
  onSelect,
}: {
  selectedId: string | null;
  onSelect: (template: NewsTemplate) => void;
}) {
  return (
    <div>
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">Choose a Broadcast Template</h2>
        <p className="text-sm text-muted-foreground">
          Pick a style — each comes with a real human anchor (green-screen removed) and ~60s scene structure.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {NEWS_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelect(t)}
            className={cn(
              "group relative overflow-hidden rounded-xl border text-left transition-all",
              selectedId === t.id
                ? "border-accent ring-2 ring-accent/40"
                : "border-border hover:border-accent/50 hover:shadow-lg"
            )}
          >
            <TemplatePreview template={t} />
            <div
              className="pointer-events-none absolute left-2 top-2 rounded-md px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide"
              style={{ backgroundColor: "#3b82f6", color: "#ffffff" }}
            >
              {t.avatarStyle}
            </div>
            {selectedId === t.id && (
              <div className="absolute right-2 top-2 rounded-full bg-accent p-1 text-background">
                <Check className="h-3 w-3" />
              </div>
            )}
            <div className="flex items-center justify-center gap-1 border-t border-border bg-card p-2 text-[10px] font-semibold text-foreground">
              <Video className="h-3 w-3" />
              Use this template
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}