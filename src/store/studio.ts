import { create } from "zustand";

export interface StudioSettings {
  model: "s2.1-pro" | "s2.1-pro-free";
  voiceId: string;
  volume: number;
  speed: number;
  normalizeLoudness: boolean;
  normalize: boolean;
  tagMode: boolean;
}

export type GenStatus = "idle" | "generating" | "done" | "error";

interface StudioState extends StudioSettings {
  generatedUrl: string | null;
  status: GenStatus;
  error: string | null;
  set: <K extends keyof StudioState>(key: K, value: StudioState[K]) => void;
  setAll: (settings: Partial<StudioSettings>) => void;
  setStatus: (status: GenStatus) => void;
  setErrorMessage: (message: string) => void;
  setGeneratedUrl: (url: string | null) => void;
  resetGeneration: () => void;
}

export const useStudio = create<StudioState>((set) => ({
  model: "s2.1-pro",
  voiceId: "",
  volume: 0,
  speed: 1.0,
  normalizeLoudness: true,
  normalize: true,
  tagMode: true,
  generatedUrl: null,
  status: "idle",
  error: null,
  set: (key, value) => set({ [key]: value } as Partial<StudioState>),
  setAll: (settings) => set(settings),
  setStatus: (status) => set({ status }),
  setErrorMessage: (message) => set({ error: message }),
  setGeneratedUrl: (url) =>
    set((s) => {
      if (s.generatedUrl && s.generatedUrl !== url) URL.revokeObjectURL(s.generatedUrl);
      return { generatedUrl: url, status: url ? "done" : s.status, error: null };
    }),
  resetGeneration: () =>
    set((s) => {
      if (s.generatedUrl) URL.revokeObjectURL(s.generatedUrl);
      return { generatedUrl: null, status: "idle", error: null };
    }),
}));