"use client";

import { useState } from "react";
import { InstantCloneForm } from "./InstantCloneForm";
import { ProCloneForm } from "./ProCloneForm";
import { VoiceDesignForm } from "../DesignTab/VoiceDesignForm";
import { CloneList } from "./CloneList";
import { Mic2, Sparkles, Wand2 } from "lucide-react";

export function KikiCloneTab({ onCloned }: { onCloned?: () => void }) {
  const [tab, setTab] = useState<"instant" | "pro" | "design">("instant");

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-foreground bg-background p-4 text-sm text-muted-foreground">
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
          <span>
            Create custom voices with Inworld's AI. <span className="font-medium text-foreground">Instant</span> clones
            need 5-15 seconds, <span className="font-medium text-foreground">Pro</span> clones use 5-30 minutes for
            maximum fidelity, or <span className="font-medium text-foreground">Design</span> a voice from text.
          </span>
        </div>
      </div>

      <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-border bg-card p-1">
        {([
          ["instant", Mic2, "Instant (5-15s)"],
          ["pro", Sparkles, "Pro (5-30 min)"],
          ["design", Wand2, "Design"],
        ] as const).map(([value, Icon, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tab === value
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {tab === "instant" && <InstantCloneForm onCloned={onCloned} />}
        {tab === "pro" && <ProCloneForm onCloned={onCloned} />}
        {tab === "design" && <VoiceDesignForm onDesigned={onCloned} />}
      </div>

      <CloneList />
    </div>
  );
}