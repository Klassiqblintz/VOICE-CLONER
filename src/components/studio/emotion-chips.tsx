"use client";

import { useState } from "react";
import { Search, ChevronDown, Tags } from "lucide-react";
import { TAG_CATEGORIES } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

const TOTAL_TAGS = TAG_CATEGORIES.reduce((sum, c) => sum + c.tags.length, 0);

export function EmotionTagChips({
  tagMode,
  strongEmotions,
  onTagModeChange,
  onInsert,
}: {
  tagMode: boolean;
  strongEmotions: boolean;
  onTagModeChange: (checked: boolean) => void;
  onInsert: (tag: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const categories = q
    ? TAG_CATEGORIES.map((c) => ({
        ...c,
        tags: c.tags.filter(
          (t) => t.tag.toLowerCase().includes(q) || t.label.toLowerCase().includes(q)
        ),
      })).filter((c) => c.tags.length > 0)
    : TAG_CATEGORIES;

  return (
    <section className="glass-card rounded-2xl p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <Tags className="h-4 w-4 text-muted-foreground" /> Tag Compatible Mode
        </h2>
        <div className="flex items-center gap-2">
          {!open && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              {TOTAL_TAGS} tags
            </span>
          )}
          <Switch checked={tagMode} onCheckedChange={onTagModeChange} />
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={open ? "Hide tag library" : "Show tag library"}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-4 space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tags… e.g. whisper, laugh, pause"
              className="pl-9"
              aria-label="Search available tags"
            />
          </div>

          {tagMode && (
            <p className="text-xs text-muted-foreground">
              Fish reads [tags] inline. They work best at the start of a full sentence — one
              emotion per sentence.
              {strongEmotions && " Strong emotions is on — simple tags are auto-intensified (max 3 per request)."}
            </p>
          )}

          {categories.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No tags match &quot;{query}&quot;.
            </p>
          ) : (
            categories.map((category) => (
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
                      disabled={!tagMode}
                      title={`Insert ${tag}`}
                      className="pill-chip px-3 py-1.5 font-mono text-xs text-muted-foreground disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {tag}
                      <span className="ml-1.5 font-sans text-[10px] text-muted-foreground/60">
                        {label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}