"use client";

import { useEffect, useRef, useState } from "react";
import { User } from "lucide-react";

export function ProfilePicture({ userId }: { userId?: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(() => {
    try {
      return localStorage.getItem(`profile-pic:${userId ?? "default"}`);
    } catch {
      return null;
    }
  });

  function handleSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    try {
      localStorage.setItem(`profile-pic:${userId ?? "default"}`, url);
    } catch {
      // ignore storage errors
    }
  }

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="Upload and adjust profile picture"
      title="Upload profile picture"
    >
      {imageUrl ? (
        <img src={imageUrl} alt="Profile picture" className="h-full w-full object-cover" />
      ) : (
        <User className="h-5 w-5 text-muted-foreground" />
      )}
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleSelect} />
    </button>
  );
}
