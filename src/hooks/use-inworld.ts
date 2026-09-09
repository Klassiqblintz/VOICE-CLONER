"use client";

import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import {
  INWORLD_MODELS,
  DELIVERY_MODES,
  STABILITY_MODES,
  STEERING_TAGS,
  SUPPORTED_LANGUAGES,
  getLanguageLabel,
} from "@/lib/inworld";
import type { DesignVoiceResponse, CloneVoiceResponse } from "@/lib/inworld";

export interface InworldVoice {
  id: string;
  inworldVoiceId?: string;
  name: string;
  description?: string;
  language?: string;
  gender?: string;
  accent?: string;
  age?: string;
  useCase?: string;
  previewUrl?: string;
  isCloned: boolean;
  type: "instant" | "professional" | "designed";
  model?: string;
  stabilityMode?: "EXPRESSIVE" | "BALANCED" | "STABLE";
  preview_file_url?: string;
  locales?: Array<{ locale: string; is_native: boolean }>;
  country?: string;
  is_pro?: boolean;
  isOwned?: boolean;
}

export interface LibraryVoice {
  id: string;
  name: string;
  description?: string;
  language?: string;
  accent?: string;
  gender?: string;
  useCase?: string;
  age?: string;
  previewUrl?: string;
  isCloned: boolean;
  type: "instant" | "professional" | "designed";
  preview_file_url?: string;
  locales?: Array<{ locale: string; is_native: boolean }>;
  country?: string;
  is_pro?: boolean;
  isOwned?: boolean;
}

async function fetchVoices(params?: { 
  language?: string; 
  gender?: string; 
  type?: string;
  page?: number;
  pageSize?: number;
  isOwner?: boolean;
}): Promise<{ voices: InworldVoice[]; hasMore: boolean; nextPageToken?: string }> {
  const searchParams = new URLSearchParams();
  if (params?.language) searchParams.set("language", params.language);
  if (params?.gender) searchParams.set("gender", params.gender);
  if (params?.type) searchParams.set("type", params.type);
  if (params?.page) searchParams.set("page", String(params.page));
  if (params?.pageSize) searchParams.set("pageSize", String(params.pageSize));
  if (params?.isOwner) searchParams.set("isOwner", "true");

  const res = await fetch(`/api/inworld/voices?${searchParams.toString()}`);
  if (!res.ok) throw new Error("Failed to load voices");
  return res.json();
}

async function fetchLibrary(params: { 
  q?: string; 
  language?: string; 
  gender?: string; 
  page?: number; 
  pageSize?: number;
} = {}): Promise<{ voices: LibraryVoice[]; hasMore: boolean; nextPageToken?: string }> {
  const searchParams = new URLSearchParams();
  if (params.q) searchParams.set("q", params.q);
  if (params.language) searchParams.set("language", params.language);
  if (params.gender) searchParams.set("gender", params.gender);
  if (params.page) searchParams.set("page", String(params.page));
  if (params.pageSize) searchParams.set("pageSize", String(params.pageSize));

  const res = await fetch(`/api/inworld/library?${searchParams.toString()}`);
  if (!res.ok) throw new Error("Failed to load voice library");
  return res.json();
}

async function fetchVoiceDetail(id: string): Promise<InworldVoice | null> {
  const res = await fetch(`/api/inworld/voices/${id}`);
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error("Failed to load voice");
  }
  return res.json();
}

export function useInworldVoices(params?: { 
  language?: string; 
  gender?: string; 
  type?: string;
  isOwner?: boolean;
}) {
  return useQuery({
    queryKey: ["inworld-voices", params],
    queryFn: () => fetchVoices(params),
    staleTime: 30_000,
  });
}

export function useInworldVoice(id: string) {
  return useQuery({
    queryKey: ["inworld-voice", id],
    queryFn: () => fetchVoiceDetail(id),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useInfiniteInworldLibrary(params: { 
  q?: string; 
  language?: string; 
  gender?: string;
  pageSize?: number;
} = {}) {
  return useInfiniteQuery({
    queryKey: ["inworld-library", params],
    queryFn: async ({ pageParam = 1 }) => {
      const result = await fetchLibrary({ ...params, page: pageParam });
      return {
        voices: result.voices,
        nextPage: result.hasMore ? (pageParam as number) + 1 : undefined,
        total: result.voices.length,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
    initialPageParam: 1,
    staleTime: 5 * 60_000,
  });
}

export function useInworldClone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { 
      sampleFile: File; 
      voiceName: string; 
      type: "instant" | "professional";
      samplePath: string;
      title: string;
      description?: string;
      language?: string;
      accent?: string;
    }) => {
      const res = await fetch("/api/inworld/clone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(180_000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Voice cloning failed");
      return json as CloneVoiceResponse;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inworld-voices"] });
    },
  });
}

export function useInworldDesign() {
  const queryClient = useQueryClient();

  const createDesign = useMutation({
    mutationFn: async (data: { prompt: string; stabilityMode: "EXPRESSIVE" | "BALANCED" | "STABLE" }) => {
      const res = await fetch("/api/inworld/design", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Voice design failed");
      return json as DesignVoiceResponse;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inworld-voices"] });
    },
  });

  const checkDesignStatus = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await fetch(`/api/inworld/design/${jobId}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to check design status");
      return json;
    },
  });

  return { createDesign, checkDesignStatus };
}

export function useInworldTTS() {
  return useMutation({
    mutationFn: async (data: {
      text: string;
      voiceId: string;
      language?: string;
      model?: "inworld-tts-2" | "inworld-tts-1.5-max" | "inworld-tts-1.5-mini";
      deliveryMode?: "STABLE" | "BALANCED" | "EXPRESSIVE";
      speed?: number;
      temperature?: number;
      outputFormat?: "mp3" | "pcm" | "wav" | "opus" | "mulaw" | "alaw";
      sampleRate?: number;
    }) => {
      const res = await fetch("/api/inworld/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(180_000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Speech generation failed");
      return json;
    },
  });
}

export function useInworldLibrary(params: { q?: string; language?: string; gender?: string; page?: number; pageSize?: number } = {}) {
  return useQuery({
    queryKey: ["inworld-library", params],
    queryFn: () => fetchLibrary(params),
    staleTime: 5 * 60_000,
    placeholderData: (previous) => previous,
  });
}

export function useUseLibraryVoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch("/api/inworld/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not add voice");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inworld-voices"] });
    },
  });
}

export function useInworldModels() {
  return { INWORLD_MODELS, DELIVERY_MODES, STABILITY_MODES, STEERING_TAGS, SUPPORTED_LANGUAGES, getLanguageLabel };
}