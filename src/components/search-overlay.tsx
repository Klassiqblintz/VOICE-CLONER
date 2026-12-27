"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useVoices } from "@/hooks/use-voices";
import { useGenerations } from "@/hooks/use-generations";
import { cn } from "@/lib/utils";
import { Mic, AudioLines, Wallet } from "lucide-react";

export function SearchOverlay() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [searchResults, setSearchResults] = useState([]);

  const { data: voices, isLoading: voicesLoading } = useVoices();
  const { data: generations, isLoading: generationsLoading } = useGenerations();

  useEffect(() => {
    if (isOpen) {
      // Debounce search to avoid excessive API calls
      const timer = setTimeout(() => {
        if (query.trim()) {
          searchResults([]);
        } else {
          searchResults([]);
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen, query]);

  useEffect(() => {
    if (isOpen && query) {
      const results = [];

      // Search voices
      if (voices) {
        results.push({
          type: "voice",
          items: voices.filter(v => 
            v.title.toLowerCase().includes(query.toLowerCase()) ||
            (v.description && v.description.toLowerCase().includes(query.toLowerCase()))
          ).map(v => ({
            label: `${v.title} - ${v.description}`,
            description: `Voice model: ${v.title}`,
            route: `/klassiq-voice/${v.id}`,
          }))
        });
      }

      // Search generations
      if (generations) {
        results.push({
          type: "generation",
          items: generations.filter(g => 
            g.voiceTitle.toLowerCase().includes(query.toLowerCase()) ||
            (g.text && g.text.toLowerCase().includes(query.toLowerCase()))
          ).map(g => ({
            label: `${g.voiceTitle}`,
            description: `Generated on ${new Date(g.createdAt).toLocaleDateString()}`,
            route: `/generations/${g.id}`,
          }))
        });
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

      quickActions.forEach(action => {
        if (action.toLowerCase().includes(query.toLowerCase())) {
          results.push({
            type: "route",
            items: [{
              label: action,
              description: "Route to " + action.toLowerCase(),
              route: `/${action.toLowerCase()}`,
            }]
          });
      });

      setSearchResults(results);
    }
  }, [query, voices, generations]);

  const handleSearch = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && query) {
      // Navigate to first result or show details
      if (searchResults.length > 0) {
        const first = searchResults[0].items[0];
        router.push(first.route);
      }
    }
  };

  const handleClose = () => {
    setQuery("");
    setIsOpen(false);
    setSearchResults([]);
    router.refresh();
  };

  return (
    <div className={cn(
      "fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-lg",
      "hidden"
    )}>
      <div className="w-full max-w-3xl p-4 relative">
        <div className="flex justify-between items-center">
          <button
            type="button"
            onClick={handleClose}
            className="text-muted-foreground hover:text-primary"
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
            aria-label="Search"
          />
        </div>

        <div className="mt-4">
          {searchResults.length > 0 ? (
            <ul className="space-y-2">
              {searchResults.map((result) => (
                <li key={result.type} className="border-t border-muted-foreground py-2">
                  {result.type === "voice" && (
                    <div className="flex items-start gap-2">
                      <Mic className="h-5 w-5 text-primary" />
                      {result.items.map((item, idx) => (
                        <div key={idx} className="text-primary font-medium">
                          {item.label}
                        </div>
                        <p className="text-[11px] text-muted-foreground">{item.description}</p>
                      </div>
                    </div>
                  )}
                  {result.type === "generation" && (
                    <div className="flex items-start gap-2">
                      <AudioLines className="h-5 w-5 text-primary" />
                      {result.items.map((item, idx) => (
                        <div key={idx} className="text-primary font-medium">
                          {item.label}
                        </div>
                        <p className="text-[11px] text-muted-foreground">{item.description}</p>
                      </div>
                    </div>
                  )}
                  {result.type === "route" && (
                    <div className="flex items-start gap-2">
                      <Wallet className="h-5 w-5 text-primary" />
                      {result.items.map((item, idx) => (
                        <div key={idx} className="text-primary font-medium">
                          {item.label}
                        </div>
                        <p className="text-[11px] text-muted-foreground">{item.description}</p>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </ul>
          ) : (
            <div className="text-center py-4 text-muted-foreground">
              No results found
            </div>
          )}
        </div>

        <div className="mt-4">
          <button
            type="button"
            onClick={handleClose}
            className="flex items-center justify-center w-full px-4 py-2 bg-primary rounded-lg text-white hover:bg-primary/80"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
