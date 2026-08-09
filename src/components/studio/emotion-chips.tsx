"use client";

import { TAG_CATEGORIES, TAG_CATEGORY_COLORS } from "@/lib/tags";
import { cn } from "@/lib/utils";

export function EmotionTagChips({
  disabled,
  onInsert,
}: {
  disabled: boolean;
  onInsert: (tag: string) => void;
}) {
  return (
    <div className="space-y-4">
      {TAG_CATEGORIES.map((category) => (
        <div key={category.name}>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            {category.name}
          </p>
          <div className="flex flex-wrap gap-2">
            {category.tags.map(({ tag, label }) => (
              <button
                key={tag}
                type="button"
                onClick={() => onInsert(tag)}
                disabled={disabled}
                title={`Insert ${tag}`}
                className={cn(
                  "rounded-full border border-border bg-muted/50 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors",
                  !disabled && TAG_CATEGORY_COLORS[category.name],
                  "disabled:cursor-not-allowed disabled:opacity-40"
                )}
              >
                {tag}
                <span className="ml-1.5 font-sans text-[10px] text-muted-foreground/60">
                  {label}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
