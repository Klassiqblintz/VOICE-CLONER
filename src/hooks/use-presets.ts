"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export interface Preset {
  id: string;
  name: string;
  voiceId: string;
  model: string;
  speed: number;
  volume: number;
  normalizeLoudness: boolean;
  normalize: boolean;
  tagMode: boolean;
  strongEmotions: boolean;
  expressiveness: number;
  createdAt: string;
}

async function fetchPresets(): Promise<Preset[]> {
  const res = await fetch("/api/presets");
  if (!res.ok) throw new Error("Failed to load presets");
  const json = await res.json();
  return json.presets ?? [];
}

export function usePresets() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["presets"],
    queryFn: fetchPresets,
  });

  const savePreset = useMutation({
    mutationFn: async (preset: {
      name: string;
      voiceId: string;
      model: string;
      speed: number;
      volume: number;
      normalizeLoudness: boolean;
      normalize: boolean;
      tagMode: boolean;
      strongEmotions: boolean;
      expressiveness: number;
    }) => {
      const res = await fetch("/api/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preset),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to save preset");
      return json.preset as Preset;
    },
    onSuccess: (preset) => {
      queryClient.setQueryData<Preset[]>(["presets"], (old) => [preset, ...(old ?? [])]);
    },
  });

  const deletePreset = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/presets/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to delete preset");
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<Preset[]>(["presets"], (old) =>
        old?.filter((p) => p.id !== id) ?? []
      );
    },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["presets"] });

  return { ...query, savePreset, deletePreset, invalidate };
}