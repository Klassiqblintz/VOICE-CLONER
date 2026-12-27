"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useVoices } from "@/hooks/use-voices";
import { useGenerations } from "@/hooks/use-generations";
import { cn } from "@/lib/utils";
import { Mic, AudioLines } from "lucide-react";

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);

  const { data: voices, isLoading: voicesLoading } = useVoices();
  const { data: generations, isLoading: generationsLoading } = useGenerations();

  useEffect(() => {
    if (!open) return;

    let results: Record<string, { label: string; description: string; route: string }[]> = {};

    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    // Search voices
    if (voices) {
      results["voices"] = voices
        .filter(
          (v) =>
            v.title.toLowerCase().includes(query.toLowerCase()) ||
            (v.description && v.description.toLowerCase().includes(query.toLowerCase())),
        )
        .map((v) => ({
          label: `${v.title} - ${v.description}`,
          description: `Voice model: ${v.title}`,
          route: `/klassiq-voice/${v.id}`,
        }));
    }

    // Search generations
    if (generations) {
      results["generations"] = generations
        .filter(
          (g) =>
            g.voiceTitle.toLowerCase().includes(query.toLowerCase()) ||
            (g.text && g.text.toLowerCase().includes(query.toLowerCase())),
        )
        .map((g) => ({
          label: g.voiceTitle,
          description: `Generated on ${new Date(g.createdAt).toLocaleDateString()}`,
          route: `/generations/${g.id}`,
        }));
    }

    // Search routes (Quick Actions)
    const quickActions = [
      "Clone a Voice",
      "Voice Studio",
      "Klassiq Voice",
      "Audio Visualizer",
      "Video & Lip Sync",
      "Media Converter",
      "Billing & Wallet",
      "Image Compressor",
      "PDF Tools",
      "Transcription",
      "Background Remover",
      "Image to Text",
    ];

    quickActions.forEach((action) => {
      if (action.toLowerCase().includes(query.toLowerCase())) {
        results["route"] = results["route"] || [];
        results["route"].push({
          label: action,
          description: "Route to " + action.toLowerCase(),
          route: `/${action.toLowerCase()}`,
        });
      }
    });

    setSearchResults(results);
  }, [open, query, voices, generations]);

  const handleSearch = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && query) {
      if (searchResults.length > 0) {
        const first = searchResults[0].items[0];
        router.push(first.route);
      }
    }
  };

  const handleClose = () => {
    setQuery("");
    setSearchResults([]);
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 backdrop-blur-lg",
        "pointer-events-auto"
      )}
      role="dialog"
      aria-modal="true"
      aria-label="Search"
    >
      <div className="w-full max-w-3xl p-4">
        <div className="flex justify-between items-start">
          <button
            type="button"
            onClick={handleClose}
            className="text-muted-foreground hover:text-primary"
            aria-label="Close search"
          >
            ×
          </button>
          <span className="text-lg font-semibold text-primary">Search</span>
        </div>

        <div className="mt-4">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleSearch}
            className="w-full p-2 rounded-md border border-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            placeholder="Search voices, generations, and routes..."
            aria-label="Search query"
          />
        </div>

        {query.trim() && !voicesLoading && !generationsLoading && searchResults.length > 0 && (
          <div className="mt-4 max-h-96 overflow-y-auto space-y-4">
            {Object.entries(searchResults).map(([type, items]) => (
              <div key={type} className="border-t border-muted-foreground py-2">
                <div className="flex items-start gap-2">
                  {type === "voices" ? <Mic className="h-5 w-5 text-primary" /> : <AudioLines className="h-5 w-5 text-primary" />}
                  {items.map((item, idx) => (
                    <div key={idx} className="flex items-start">
                      <div className="text-primary font-medium">{item.label}</div>
                      <p className="text-[11px] text-muted-foreground">{item.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : query.trim() && !voicesLoading && !generationsLoading ? (
          <div className="mt-4 text-center py-8 text-muted-foreground">
            No results found for "{query}"
          </div>
        ) : null}

        <div className="mt-4">
          <button
            type="button"
            onClick={handleClose}
            className="flex items-center justify-center w-full px-4 py-2 bg-primary rounded-lg text-white text-sm hover:bg-primary/80"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
