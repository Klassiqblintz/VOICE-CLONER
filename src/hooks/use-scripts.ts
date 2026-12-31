"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export interface Script {
  id: string;
  name: string;
  text: string;
  voiceId: string | null;
  settings: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

async function fetchScripts(): Promise<Script[]> {
  const res = await fetch("/api/scripts");
  if (!res.ok) throw new Error("Failed to load scripts");
  const json = await res.json();
  return json.scripts ?? [];
}

export function useScripts() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["scripts"],
    queryFn: fetchScripts,
    staleTime: 30_000,
  });

  const saveScript = useMutation({
    mutationFn: async (script: {
      name: string;
      text: string;
      voiceId?: string | null;
      settings?: Record<string, unknown>;
    }) => {
      const res = await fetch("/api/scripts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(script),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to save script");
      return json.script as Script;
    },
    onSuccess: (script) => {
      queryClient.setQueryData<Script[]>(["scripts"], (old) => [script, ...(old ?? [])]);
    },
  });

  const updateScript = useMutation({
    mutationFn: async ({
      id,
      ...patch
    }: {
      id: string;
      name?: string;
      text?: string;
      voiceId?: string | null;
      settings?: Record<string, unknown>;
    }) => {
      const res = await fetch(`/api/scripts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to update script");
      return json.script as Script;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Script[]>(["scripts"], (old) =>
        (old ?? []).map((s) => (s.id === updated.id ? updated : s))
      );
    },
  });

  const deleteScript = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/scripts/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to delete script");
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<Script[]>(["scripts"], (old) =>
        old?.filter((s) => s.id !== id) ?? []
      );
    },
  });

  return { ...query, saveScript, updateScript, deleteScript };
}
