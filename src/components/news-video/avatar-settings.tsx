"use client";

import { useRef } from "react";
import { ImagePlus, Trash2, User } from "lucide-react";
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

  const setAvatar = (patch: { name?: string; role?: string; imageUrl?: string }) => {
    onChange({ ...storyboard, avatar: { name: "", role: "", ...storyboard.avatar, ...patch } });
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result);
      setAvatar({ imageUrl: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-4">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-accent">
          {avatarImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarImage} alt="Avatar" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-muted text-muted-foreground">
              <User className="h-8 w-8" />
            </div>
          )}
          {avatarImage && (
            <button
              type="button"
              onClick={() => setAvatar({ imageUrl: "" })}
              className="absolute right-0 top-0 rounded-full bg-black/70 p-1 text-white hover:text-red-400"
              aria-label="Remove avatar photo"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">Broadcast Avatar</p>
          <p className="text-xs text-muted-foreground">
            Upload your own photo, or use the generated presenter. The avatar animates while narrating.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <ImagePlus className="h-4 w-4" /> Upload photo
            </Button>
            {avatarImage && (
              <Button variant="ghost" size="sm" onClick={() => setAvatar({ imageUrl: "" })}>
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
    </div>
  );
}