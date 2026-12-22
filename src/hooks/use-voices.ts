"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export interface Voice {
  id: string;
  fishModelId: string;
  title: string;
  description: string | null;
  state: string;
  createdAt: string;
}

async function fetchVoices(): Promise<Voice[]> {
  const res = await fetch("/api/voices");
  if (!res.ok) throw new Error("Failed to load voices");
  const json = await res.json();
  return json.voices ?? [];
}

export function useVoices() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["voices"],
    queryFn: fetchVoices,
    staleTime: 30_000,
  });

  const deleteVoice = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/voices/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to delete voice");
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<Voice[]>(["voices"], (old) =>
        old?.filter((v) => v.id !== id) ?? []
      );
    },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["voices"] });

  return { ...query, deleteVoice, invalidate };
}