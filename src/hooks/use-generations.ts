"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export interface Generation {
  id: string;
  voiceId: string;
  voiceTitle: string;
  text: string;
  model: string;
  speed: number;
  volume: number;
  variantCount: number;
  selectedVariant: number | null;
  createdAt: string;
}

async function fetchGenerations(): Promise<Generation[]> {
  const res = await fetch("/api/generations");
  if (!res.ok) throw new Error("Failed to load generation history");
  const json = await res.json();
  return json.generations ?? [];
}

export function useGenerations() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["generations"],
    queryFn: fetchGenerations,
  });

  const selectVariant = useMutation({
    mutationFn: async ({ id, variant }: { id: string; variant: number }) => {
      const res = await fetch(`/api/generations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedVariant: variant }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to save selection");
      return { id, variant };
    },
    onSuccess: ({ id, variant }) => {
      queryClient.setQueryData<Generation[]>(["generations"], (old) =>
        old?.map((g) => (g.id === id ? { ...g, selectedVariant: variant } : g)) ?? []
      );
    },
  });

  const deleteGeneration = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/generations/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to delete generation");
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<Generation[]>(["generations"], (old) =>
        old?.filter((g) => g.id !== id) ?? []
      );
    },
  });

  const clearHistory = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/generations", { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to clear history");
      return json;
    },
    onSuccess: () => {
      queryClient.setQueryData<Generation[]>(["generations"], () => []);
    },
  });

  const regenerateGeneration = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/generations/${id}/regenerate`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to regenerate");
      return json as { id: string; variantCount: number; added: number };
    },
    onSuccess: (data) => {
      queryClient.setQueryData<Generation[]>(["generations"], (old) =>
        old?.map((g) => (g.id === data.id ? { ...g, variantCount: data.variantCount } : g)) ?? []
      );
    },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["generations"] });

  return { ...query, selectVariant, deleteGeneration, clearHistory, regenerateGeneration, invalidate };
}
