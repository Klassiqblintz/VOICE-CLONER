import { create } from "zustand";

export interface StudioSettings {
  model: "s2.1-pro" | "s2.1-pro-free";
  voiceId: string;
  volume: number;
  speed: number;
  normalizeLoudness: boolean;
  normalize: boolean;
  tagMode: boolean;
  strongEmotions: boolean;
  expressiveness: number;
}

export type GenStatus = "idle" | "generating" | "done" | "error";

export interface Variant {
  index: number;
  url: string;
}

interface StudioState extends StudioSettings {
  generatedUrl: string | null;
  variants: Variant[];
  selectedVariant: number | null;
  generationId: string | null;
  status: GenStatus;
  error: string | null;
  set: <K extends keyof StudioState>(key: K, value: StudioState[K]) => void;
  setAll: (settings: Partial<StudioSettings>) => void;
  setStatus: (status: GenStatus) => void;
  setErrorMessage: (message: string) => void;
  setGeneratedUrl: (url: string | null) => void;
  setVariants: (variants: Variant[], generationId: string) => void;
  setSelectedVariant: (index: number | null) => void;
  resetGeneration: () => void;
}

function revokeVariants(variants: Variant[]) {
  for (const v of variants) URL.revokeObjectURL(v.url);
}

export const useStudio = create<StudioState>((set) => ({
  model: "s2.1-pro-free",
  voiceId: "",
  volume: 0,
  speed: 1.0,
  normalizeLoudness: true,
  normalize: true,
  tagMode: true,
  strongEmotions: false,
  expressiveness: 0.7,
  generatedUrl: null,
  variants: [],
  selectedVariant: null,
  generationId: null,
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
  setVariants: (variants, generationId) =>
    set((s) => {
      revokeVariants(s.variants);
      return {
        variants,
        generationId,
        selectedVariant: null,
        generatedUrl: variants[0]?.url ?? null,
        status: "done",
        error: null,
      };
    }),
  setSelectedVariant: (index) =>
    set((s) => {
      const variant = s.variants.find((v) => v.index === index);
      return {
        selectedVariant: index,
        generatedUrl: variant ? variant.url : s.generatedUrl,
      };
    }),
  resetGeneration: () =>
    set((s) => {
      if (s.generatedUrl) URL.revokeObjectURL(s.generatedUrl);
      revokeVariants(s.variants);
      return {
        generatedUrl: null,
        variants: [],
        selectedVariant: null,
        generationId: null,
        status: "idle",
        error: null,
      };
    }),
}));
