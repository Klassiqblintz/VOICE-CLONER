"use client";

import { useState } from "react";
import { KikiCloneTab } from "./CloneTab/KikiCloneTab";
import { KikiTtsTab } from "./TtsTab/KikiTtsTab";
import { KikiRealtimeTab } from "./RealtimeTab/KikiRealtimeTab";
import { KikiLibraryTab } from "./LibraryTab/KikiLibraryTab";
import { KikiDesignTab } from "./DesignTab/KikiDesignTab";
import { Mic2, Type, Mic, Library, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = "clone" | "tts" | "realtime" | "library" | "design";

export function KlassiqVoicePanel() {
  const [tab, setTab] = useState<Tab>("clone");

  const tabs = [
    { id: "clone" as Tab, label: "Clone", icon: Mic2, description: "Instant & Pro voice cloning" },
    { id: "tts" as Tab, label: "Text-to-Speech", icon: Type, description: "Generate speech with steering" },
    { id: "realtime" as Tab, label: "Realtime", icon: Mic, description: "Voice agents & streaming" },
    { id: "library" as Tab, label: "Library", icon: Library, description: "Browse & add voices" },
    { id: "design" as Tab, label: "Design", icon: Sparkles, description: "Create voices from text" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex gap-1 rounded-xl border border-border bg-muted/60 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            title={t.description}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-colors",
              tab === t.id
                ? "bg-foreground text-background shadow-sm"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            )}
          >
            <t.icon className="h-4 w-4" />
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {tab === "clone" && <KikiCloneTab />}
      {tab === "tts" && <KikiTtsTab />}
      {tab === "realtime" && <KikiRealtimeTab />}
      {tab === "library" && <KikiLibraryTab />}
      {tab === "design" && <KikiDesignTab />}
    </div>
  );
}