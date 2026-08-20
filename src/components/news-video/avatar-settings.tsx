"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2, User, Video, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { AvatarStyle, Storyboard } from "@/lib/news-video/types";

const STYLE_LABELS: Record<AvatarStyle, string> = {
  studio: "Studio anchor (left)",
  corner: "Corner reporter (top-right)",
  split: "Interview (host + guest)",
  bottom: "Lower-third anchor (bottom)",
  grid: "Compact (top-left)",
  overlay: "Overlay reporter (bottom-right)",
};

const STOCK_ANCHORS = [
  {
    id: "maleDesk",
    name: "James Anderson",
    role: "Senior Anchor",
    videoUrl: "https://assets.mixkit.co/videos/24263/24263-720.mp4",
    chromaKey: true,
    preview: "https://assets.mixkit.co/videos/24263/24263-thumb-360-0.jpg",
    description: "Professional male anchor at desk with tablet/headset",
  },
  {
    id: "maleTablet",
    name: "David Chen",
    role: "News Presenter",
    videoUrl: "https://assets.mixkit.co/videos/24155/24155-720.mp4",
    chromaKey: true,
    preview: "https://assets.mixkit.co/videos/24155/24155-thumb-360-0.jpg",
    description: "Male presenter with tablet, green screen",
  },
  {
    id: "maleEnergetic",
    name: "Marcus Webb",
    role: "Breaking News Anchor",
    videoUrl: "https://assets.mixkit.co/videos/24401/24401-720.mp4",
    chromaKey: true,
    preview: "https://assets.mixkit.co/videos/24401/24401-thumb-360-0.jpg",
    description: "Energetic male anchor, breaking news style",
  },
  {
    id: "femaleStudio",
    name: "Sarah Mitchell",
    role: "Evening Anchor",
    videoUrl: "https://assets.mixkit.co/videos/28292/28292-720.mp4",
    chromaKey: true,
    preview: "https://assets.mixkit.co/videos/28292/28292-thumb-360-0.jpg",
    description: "Female anchor in newsroom, green screen",
  },
  {
    id: "femaleReporter",
    name: "Elena Rodriguez",
    role: "Field Reporter",
    videoUrl: "https://assets.mixkit.co/videos/28293/28293-720.mp4",
    chromaKey: true,
    preview: "https://assets.mixkit.co/videos/28293/28293-thumb-360-0.jpg",
    description: "Female reporter with microphone, chroma green",
  },
];

export function AvatarSettings({
  storyboard,
  onChange,
  avatarImage,
}: {
  storyboard: Storyboard;
  onChange: (sb: Storyboard) => void;
  avatarImage: string | null;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const [loadingVideo, setLoadingVideo] = useState<string | null>(null);

  const setAvatar = (patch: {
    name?: string;
    role?: string;
    imageUrl?: string;
    videoUrl?: string;
    chromaKey?: boolean;
    videoLoop?: boolean;
  }) => {
    onChange({
      ...storyboard,
      avatar: {
        name: "",
        role: "",
        chromaKey: false,
        videoLoop: true,
        ...storyboard.avatar,
        ...patch,
      },
    });
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result);
      setAvatar({ imageUrl: dataUrl, videoUrl: "" });
    };
    reader.readAsDataURL(file);
  };

  const handleVideoFile = (file: File | undefined) => {
    if (!file) return;
    setLoadingVideo(file.name);
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result);
      setAvatar({ videoUrl: dataUrl, imageUrl: "", chromaKey: false });
      setLoadingVideo(null);
    };
    reader.readAsDataURL(file);
  };

  const selectStockAnchor = (anchor: typeof STOCK_ANCHORS[0]) => {
    setAvatar({
      name: anchor.name,
      role: anchor.role,
      videoUrl: anchor.videoUrl,
      chromaKey: anchor.chromaKey,
      imageUrl: "",
    });
  };

  const currentVideoUrl = storyboard.avatar?.videoUrl;
  const isStockVideo = STOCK_ANCHORS.some((a) => a.videoUrl === currentVideoUrl);

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-4">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-accent">
          {avatarImage ? (
            <img src={avatarImage} alt="Avatar" className="h-full w-full object-cover" />
          ) : currentVideoUrl ? (
            <video
              src={currentVideoUrl}
              className="h-full w-full object-cover"
              muted
              playsInline
              autoPlay
              loop
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-muted text-muted-foreground">
              <User className="h-8 w-8" />
            </div>
          )}
          {(avatarImage || currentVideoUrl) && (
            <button
              type="button"
              onClick={() => setAvatar({ imageUrl: "", videoUrl: "" })}
              className="absolute right-0 top-0 rounded-full bg-black/70 p-1 text-white hover:text-red-400"
              aria-label="Remove avatar"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">Broadcast Avatar</p>
          <p className="text-xs text-muted-foreground">
            Choose a stock anchor, upload your own video, or use a photo. The avatar animates while narrating.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <ImagePlus className="h-4 w-4" /> Upload photo
            </Button>
            <Button variant="outline" size="sm" onClick={() => videoRef.current?.click()}>
              <Video className="h-4 w-4" /> Upload video
            </Button>
            {(avatarImage || currentVideoUrl) && (
              <Button variant="ghost" size="sm" onClick={() => setAvatar({ imageUrl: "", videoUrl: "" })}>
                Use generated
              </Button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <input
            ref={videoRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => handleVideoFile(e.target.files?.[0])}
          />
        </div>
      </div>

      {loadingVideo && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Processing video: {loadingVideo}...</span>
        </div>
      )}

      <div className="space-y-3">
        <Label className="block text-xs text-muted-foreground mb-2">
          Stock Anchors (free, ready to use)
        </Label>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {STOCK_ANCHORS.map((anchor) => (
            <button
              key={anchor.id}
              type="button"
              onClick={() => selectStockAnchor(anchor)}
              className={`relative p-3 rounded-lg border-2 transition-all ${
                currentVideoUrl === anchor.videoUrl
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <div className="aspect-video rounded-md overflow-hidden bg-muted relative">
                <img
                  src={anchor.preview}
                  alt={anchor.name}
                  className="h-full w-full object-cover opacity-80"
                />
                {anchor.chromaKey && (
                  <span className="absolute bottom-1 left-1 px-1.5 py-0.5 text-xs bg-green-500/90 text-white rounded">
                    Green Screen
                  </span>
                )}
              </div>
              <div className="mt-2">
                <p className="text-sm font-medium text-foreground">{anchor.name}</p>
                <p className="text-xs text-muted-foreground">{anchor.role}</p>
                <p className="text-[10px] text-muted-foreground/70 mt-0.5 line-clamp-1">
                  {anchor.description}
                </p>
              </div>
              {currentVideoUrl === anchor.videoUrl && (
                <div className="absolute top-2 right-2 bg-primary text-primary-foreground px-1.5 py-0.5 rounded text-xs font-medium">
                  Selected
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="mb-1 block text-xs text-muted-foreground">Anchor name</Label>
          <Input
            value={storyboard.avatar?.name || ""}
            onChange={(e) => setAvatar({ name: e.target.value })}
            placeholder="Alex Carter"
          />
        </div>
        <div>
          <Label className="mb-1 block text-xs text-muted-foreground">Role / title</Label>
          <Input
            value={storyboard.avatar?.role || ""}
            onChange={(e) => setAvatar({ role: e.target.value })}
            placeholder="Lead Anchor"
          />
        </div>
      </div>

      <div>
        <Label className="mb-1 block text-xs text-muted-foreground">Avatar layout</Label>
        <Select
          value={storyboard.avatarStyle || "studio"}
          onChange={(e) => onChange({ ...storyboard, avatarStyle: e.target.value as AvatarStyle })}
        >
          {(Object.keys(STYLE_LABELS) as AvatarStyle[]).map((s) => (
            <option key={s} value={s}>
              {STYLE_LABELS[s]}
            </option>
          ))}
        </Select>
      </div>

      {isStockVideo && (
        <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg text-sm">
          <p className="text-green-400 font-medium">Green screen anchor selected</p>
          <p className="text-xs text-green-300 mt-1">
            The green background will be automatically removed so the anchor appears in your virtual newsroom.
          </p>
        </div>
      )}
    </div>
  );
}