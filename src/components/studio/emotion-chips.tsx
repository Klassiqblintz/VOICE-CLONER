"use client";

import { EMOTION_TAGS } from "@/lib/tags";
import { cn } from "@/lib/utils";

const chipStyles: Record<string, string> = {
  "[whisper]": "hover:border-purple-500/50 hover:bg-purple-500/10 hover:text-purple-300",
  "[excited]": "hover:border-amber-500/50 hover:bg-amber-500/10 hover:text-amber-300",
  "[angry]": "hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-300",
  "[sad]": "hover:border-blue-500/50 hover:bg-blue-500/10 hover:text-blue-300",
  "[gasp]": "hover:border-pink-500/50 hover:bg-pink-500/10 hover:text-pink-300",
  "[laugh]": "hover:border-emerald-500/50 hover:bg-emerald-500/10 hover:text-emerald-300",
  "[pause]": "hover:border-zinc-400/50 hover:bg-zinc-500/10 hover:text-zinc-200",
  "[clear throat]": "hover:border-cyan-500/50 hover:bg-cyan-500/10 hover:text-cyan-300",
};

export function EmotionTagChips({
  disabled,
  onInsert,
}: {
  disabled: boolean;
  onInsert: (tag: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {EMOTION_TAGS.map(({ tag, label }) => (
        <button
          key={tag}
          type="button"
          onClick={() => onInsert(tag)}
          disabled={disabled}
          title={`Insert ${tag}`}
          className={cn(
            "rounded-full border border-border bg-muted/50 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors",
            !disabled && chipStyles[tag],
            "disabled:cursor-not-allowed disabled:opacity-40"
          )}
        >
          {tag}
          <span className="ml-1.5 font-sans text-[10px] text-muted-foreground/60">{label}</span>
        </button>
      ))}
    </div>
  );
}