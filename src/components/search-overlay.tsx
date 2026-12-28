"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useVoices } from "@/hooks/use-voices";
import { useGenerations } from "@/hooks/use-generations";
import { Mic, AudioLines } from "lucide-react";

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

interface SearchHit {
  label: string;
  description: string;
  route: string;
}

type SearchResults = Record<string, SearchHit[]>;

const QUICK_ACTIONS: { label: string; route: string }[] = [
  { label: "Clone a Voice", route: "/clone" },
  { label: "Voice Studio", route: "/studio" },
  { label: "Klassiq Voice", route: "/klassiq-voice" },
  { label: "Audio Visualizer", route: "/visualizer" },
  { label: "Video & Lip Sync", route: "/lipsync" },
  { label: "Media Converter", route: "/media-converter" },
  { label: "Billing & Wallet", route: "/billing" },
  { label: "Image Compressor", route: "/compressor" },
  { label: "PDF Tools", route: "/pdf-tools" },
  { label: "Transcription", route: "/transcribe" },
  { label: "Background Remover", route: "/bg-remover" },
  { label: "Image to Text", route: "/image-to-text" },
  { label: "QR Studio", route: "/qr-studio" },
  { label: "Image Combiner", route: "/image-combiner" },
];

export function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResults>({});

  const { data: voices, isLoading: voicesLoading } = useVoices();
  const { data: generations, isLoading: generationsLoading } = useGenerations();

  useEffect(() => {
    if (!open) return;

    const q = query.trim().toLowerCase();
    if (!q) {
      setSearchResults({});
      return;
    }

    const results: SearchResults = {};

    const voiceHits: SearchHit[] = (voices ?? [])
      .filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          (v.description != null && v.description.toLowerCase().includes(q)),
      )
      .map((v) => ({
        label: v.title,
        description: `Voice model${v.description ? ` — ${v.description}` : ""}`,
        route: "/klassiq-voice",
      }));
    if (voiceHits.length > 0) results["voices"] = voiceHits;

    const generationHits: SearchHit[] = (generations ?? [])
      .filter(
        (g) =>
          g.voiceTitle.toLowerCase().includes(q) ||
          (g.text != null && g.text.toLowerCase().includes(q)),
      )
      .map((g) => ({
        label: g.voiceTitle,
        description: `Generated ${new Date(g.createdAt).toLocaleDateString()}`,
        route: "/studio",
      }));
    if (generationHits.length > 0) results["generations"] = generationHits;

    const routeHits: SearchHit[] = QUICK_ACTIONS.filter((a) =>
      a.label.toLowerCase().includes(q),
    ).map((a) => ({
      label: a.label,
      description: "Open tool",
      route: a.route,
    }));
    if (routeHits.length > 0) results["tools"] = routeHits;

    setSearchResults(results);
  }, [open, query, voices, generations]);

  const handleClose = () => {
    setQuery("");
    setSearchResults({});
    onClose();
  };

  const handleNavigate = (route: string) => {
    setQuery("");
    setSearchResults({});
    onClose();
    router.push(route);
  };

  if (!open) return null;

  const entries = Object.entries(searchResults);
  const hasAny = entries.length > 0;
  const isIdle = !query.trim();

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-overlay/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Search"
    >
      <div className="w-full max-w-3xl rounded-2xl border border-border bg-card p-4 shadow-2xl">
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
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-md border border-border bg-input p-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            placeholder="Search voices, generations, and tools..."
            aria-label="Search query"
          />
        </div>

        {!isIdle && !voicesLoading && !generationsLoading ? (
          hasAny ? (
            <div className="mt-4 max-h-96 overflow-y-auto space-y-4">
              {entries.map(([type, items]) => (
                <section key={type}>
                  <h3 className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
                    {type}
                  </h3>
                  <ul className="space-y-2">
                    {items.map((item) => (
                      <li key={item.route + item.label}>
                        <button
                          type="button"
                          onClick={() => handleNavigate(item.route)}
                          className="w-full text-left flex items-start gap-2 border border-border rounded-lg p-2 hover:bg-muted"
                        >
                          <span className="shrink-0 text-primary">
                            {type === "voices" ? (
                              <Mic className="h-4 w-4" />
                            ) : (
                              <AudioLines className="h-4 w-4" />
                            )}
                          </span>
                          <span className="flex-1">
                            <span className="block text-sm font-medium text-foreground">
                              {item.label}
                            </span>
                            <span className="block text-[11px] text-muted-foreground">
                              {item.description}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <div className="mt-4 text-center py-8 text-muted-foreground">
              No results found for &ldquo;{query}&rdquo;
            </div>
          )
        ) : null}

        <div className="mt-4">
          <button
            type="button"
            onClick={handleClose}
            className="flex items-center justify-center w-full px-4 py-2 bg-primary rounded-lg text-primary-foreground text-sm hover:bg-primary/80"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
