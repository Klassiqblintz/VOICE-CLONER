"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export interface LipsyncVideo {
  id: string;
  voiceId: string;
  voiceTitle: string;
  text: string;
  status: string;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

async function fetchLipsyncs(): Promise<LipsyncVideo[]> {
  const res = await fetch("/api/lipsync");
  if (!res.ok) throw new Error("Failed to load lipsync history");
  const json = await res.json();
  return json.lipsyncs ?? [];
}

export function useLipsyncs() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["lipsyncs"],
    queryFn: fetchLipsyncs,
    refetchInterval: 8000,
  });

  const create = useMutation({
    mutationFn: async (payload: { voiceId: string; text: string; videoPath: string }) => {
      const res = await fetch("/api/lipsync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not start lipsync");
      return json as { id: string };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["lipsyncs"] }),
  });

  const getStatus = async (id: string) => {
    const res = await fetch(`/api/lipsync/${id}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? "Could not check lipsync status");
    return json as { status: string; error?: string | null; videoUrl?: string | null };
  };

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/lipsync/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to delete lipsync video");
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<LipsyncVideo[]>(["lipsyncs"], (old) =>
        old?.filter((l) => l.id !== id) ?? []
      );
    },
  });

  return { ...query, create, getStatus, remove };
}
