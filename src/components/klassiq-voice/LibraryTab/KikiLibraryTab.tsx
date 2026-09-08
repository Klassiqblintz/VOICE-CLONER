"use client";

import { useState, useCallback, useMemo } from "react";
import { Search, Loader2, Check, Globe, Star, Mic2, Sparkles, ArrowRight, Play } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { toast } from "@/store/toast";
import { useInfiniteInworldLibrary, useUseLibraryVoice, useInworldVoices } from "@/hooks/use-inworld";
import { getLanguageLabel } from "@/lib/inworld";

export function KikiLibraryTab() {
  const { data, isLoading, isFetchingNextPage, fetchNextPage, hasNextPage } = useInfiniteInworldLibrary();
  const addLibraryVoice = useUseLibraryVoice();
  const { data: myVoices } = useInworldVoices({ isOwner: true });
  const languageLabel = getLanguageLabel;
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("");
  const [gender, setGender] = useState("");
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());

  const myVoiceIds = useMemo(() => new Set(myVoices?.voices?.map((v) => v.id) ?? []), [myVoices]);

  // Flatten all pages into a single array
  const allVoices = useMemo(() => {
    if (!data?.pages) return [];
    return data.pages.flatMap((page) => page.voices);
  }, [data]);

  const filtered = useMemo(() => {
    return (allVoices as any[]).filter((v) => {
      if (myVoiceIds.has(v.id)) return false;
      const q = query.trim().toLowerCase();
      if (q && !v.name.toLowerCase().includes(q) && !(v.description?.toLowerCase().includes(q) ?? false)) {
        return false;
      }
      if (language && v.language !== language) return false;
      if (gender && v.gender !== gender) return false;
      return true;
    });
  }, [allVoices, query, language, gender, myVoiceIds]);

  const loadMore = useCallback(() => {
    if (!isFetchingNextPage && hasNextPage) {
      fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  async function handleUse(v: any) {
    if (addedIds.has(v.id)) return;
    try {
      await addLibraryVoice.mutateAsync(v.id);
      setAddedIds((prev) => new Set(prev).add(v.id));
      toast(`"${v.name}" added to your voices`, "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not add this voice", "error");
    }
  }

  async function handlePreview(v: any) {
    if (!v.previewUrl) return;
    const audio = new Audio(v.previewUrl);
    audio.play().catch(() => toast("Could not play preview", "error"));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the voice library…"
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Select value={language} onChange={(e) => setLanguage(e.target.value)} className="w-40">
            <option value="">All languages</option>
            <option value="en">English</option>
            <option value="es">Spanish</option>
            <option value="fr">French</option>
            <option value="de">German</option>
            <option value="zh">Chinese</option>
            <option value="ja">Japanese</option>
            <option value="hi">Hindi</option>
            <option value="ar">Arabic</option>
            <option value="pt">Portuguese</option>
            <option value="ru">Russian</option>
            <option value="ko">Korean</option>
            <option value="it">Italian</option>
            <option value="tr">Turkish</option>
            <option value="nl">Dutch</option>
            <option value="pl">Polish</option>
            <option value="vi">Vietnamese</option>
            <option value="th">Thai</option>
            <option value="id">Indonesian</option>
            <option value="ms">Malay</option>
            <option value="tl">Tagalog</option>
            <option value="sv">Swedish</option>
            <option value="no">Norwegian</option>
            <option value="da">Danish</option>
            <option value="fi">Finnish</option>
            <option value="he">Hebrew</option>
            <option value="cs">Czech</option>
            <option value="hu">Hungarian</option>
            <option value="ro">Romanian</option>
            <option value="bg">Bulgarian</option>
            <option value="hr">Croatian</option>
            <option value="sk">Slovak</option>
            <option value="sl">Slovenian</option>
            <option value="et">Estonian</option>
            <option value="lv">Latvian</option>
            <option value="lt">Lithuanian</option>
            <option value="el">Greek</option>
            <option value="uk">Ukrainian</option>
            <option value="ka">Georgian</option>
            <option value="yue">Cantonese</option>
            <option value="bn">Bengali</option>
            <option value="ta">Tamil</option>
            <option value="te">Telugu</option>
            <option value="gu">Gujarati</option>
            <option value="kn">Kannada</option>
            <option value="ml">Malayalam</option>
            <option value="mr">Marathi</option>
            <option value="sw">Swahili</option>
          </Select>
          <Select value={gender} onChange={(e) => setGender(e.target.value)} className="w-36">
            <option value="">All genders</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="neutral">Neutral</option>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          <Loader2 className="mx-auto h-4 w-4 animate-spin" /> Loading library…
        </p>
      ) : filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
          {allVoices.length === 0
            ? "The voice library is empty right now — check back soon."
            : "No voices match that search."}
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((v) => (
              <div key={v.id} className="glass-card flex flex-col gap-3 rounded-xl p-4 hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{v.name}</p>
                    {v.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{v.description}</p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      {v.language && (
                        <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
                          <Globe className="h-3 w-3" /> {languageLabel(v.language)}
                        </span>
                      )}
                      {v.gender && (
                        <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
                          <Star className="h-3 w-3" /> {v.gender.charAt(0).toUpperCase() + v.gender.slice(1)}
                        </span>
                      )}
                      {v.country && (
                        <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
                          <Sparkles className="h-3 w-3" /> {v.country}
                        </span>
                      )}
                      {v.isPro && (
                        <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-500 text-[10px] font-semibold">
                          PRO
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {v.previewUrl && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Preview"
                        onClick={() => handlePreview(v)}
                        className="text-emerald-500 hover:text-emerald-500"
                      >
                        <Play className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 pt-2">
                  {myVoiceIds.has(v.id) ? (
                    <Button
                      variant="outline"
                      className="flex-1"
                      disabled
                    >
                      <Check className="h-4 w-4" /> Added
                    </Button>
                  ) : (
                    <Button
                      variant={addedIds.has(v.id) ? "outline" : "default"}
                      onClick={() => handleUse(v)}
                      disabled={addLibraryVoice.isPending || addedIds.has(v.id)}
                      className="flex-1"
                    >
                      {addedIds.has(v.id) ? (
                        <>
                          <Check className="h-4 w-4" /> Added
                        </>
                      ) : addLibraryVoice.isPending && addLibraryVoice.variables === v.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <Mic2 className="h-4 w-4" /> Use this voice
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {hasNextPage && (
            <div className="text-center pt-4">
              <Button
                variant="outline"
                onClick={loadMore}
                disabled={isFetchingNextPage}
                className="w-full sm:w-auto"
              >
                {isFetchingNextPage ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <ArrowRight className="h-4 w-4" /> Load more voices
                  </>
                )}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}