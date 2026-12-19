import { create } from "zustand";
import type { ServiceType, VoiceItem } from "@/types/services";

export type QualityPreset = "fast" | "balanced" | "studio";

export function toOmniVoiceLang(localeOrId: string | null | undefined): string {
  if (!localeOrId) return "en";
  const lower = localeOrId.toLowerCase();
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("ru")) return "ru";
  if (lower.startsWith("es")) return "es";
  if (lower.startsWith("fr")) return "fr";
  if (lower.startsWith("de")) return "de";
  if (lower.startsWith("zh")) return "zh";
  if (lower === "yue") return "yue";
  if (lower.startsWith("ja")) return "ja";
  if (lower.startsWith("ko")) return "ko";
  if (lower.startsWith("hi")) return "hi";
  if (lower.startsWith("ar") || lower === "arb") return "arb";
  if (lower.startsWith("pt")) return "pt";
  if (lower.startsWith("it")) return "it";
  if (lower.startsWith("ne") || lower === "npi") return "npi";
  return lower.split("-")[0] || "en";
}

interface VoiceState {
  voices: VoiceItem[];
  selectedVoiceIds: Record<ServiceType, string | null>;
  selectedLanguage: string;
  preset: QualityPreset;
  numStep: number;
  speed: number;
  guidanceScale: number;
  normalizeText: boolean;

  setVoices: (voices: VoiceItem[]) => void;
  addVoice: (voice: VoiceItem) => void;
  removeVoice: (voiceId: string) => void;
  getVoices: () => VoiceItem[];
  getSelectedVoice: (service: ServiceType) => VoiceItem | null;
  selectVoice: (service: ServiceType, voiceId: string) => void;
  setSelectedLanguage: (lang: string) => void;
  setPreset: (preset: QualityPreset) => void;
  setNumStep: (steps: number) => void;
  setSpeed: (speed: number) => void;
  setGuidanceScale: (scale: number) => void;
  setNormalizeText: (normalize: boolean) => void;
}

export const useVoiceStore = create<VoiceState>((set, get) => ({
  voices: [],
  selectedVoiceIds: {
    mono_v1: null,
    voice_clone: null,
    voice_library: null,
  },
  selectedLanguage: "en",
  preset: "balanced",
  numStep: 16,
  speed: 1.0,
  guidanceScale: 2.0,
  normalizeText: true,

  setVoices: (voices) =>
    set((state) => {
      const firstVoice = voices[0] ?? null;
      const monoVoiceId =
        state.selectedVoiceIds.mono_v1 &&
        voices.some((v) => v.id === state.selectedVoiceIds.mono_v1)
          ? state.selectedVoiceIds.mono_v1
          : (firstVoice?.id ?? null);
      const activeVoice =
        voices.find((v) => v.id === monoVoiceId) ?? firstVoice;
      return {
        voices,
        selectedVoiceIds: {
          ...state.selectedVoiceIds,
          mono_v1: monoVoiceId,
        },
        selectedLanguage: activeVoice
          ? toOmniVoiceLang(activeVoice.language)
          : state.selectedLanguage,
      };
    }),

  addVoice: (voice) =>
    set((state) => ({
      voices: [voice, ...state.voices.filter((v) => v.id !== voice.id)],
    })),

  removeVoice: (voiceId) =>
    set((state) => {
      const nextVoices = state.voices.filter((v) => v.id !== voiceId);
      const nextMonoId =
        state.selectedVoiceIds.mono_v1 === voiceId
          ? (nextVoices[0]?.id ?? null)
          : state.selectedVoiceIds.mono_v1;
      const activeVoice = nextVoices.find((v) => v.id === nextMonoId);
      return {
        voices: nextVoices,
        selectedVoiceIds: {
          ...state.selectedVoiceIds,
          mono_v1: nextMonoId,
        },
        ...(activeVoice
          ? { selectedLanguage: toOmniVoiceLang(activeVoice.language) }
          : {}),
      };
    }),

  getVoices: () => get().voices,

  getSelectedVoice: (service) => {
    const { voices, selectedVoiceIds } = get();
    const id = selectedVoiceIds[service];
    if (!id) return voices[0] ?? null;
    return voices.find((v) => v.id === id) ?? voices[0] ?? null;
  },

  selectVoice: (service, voiceId) =>
    set((state) => {
      const picked = state.voices.find((v) => v.id === voiceId);
      return {
        selectedVoiceIds: {
          ...state.selectedVoiceIds,
          [service]: voiceId,
        },
        ...(picked
          ? { selectedLanguage: toOmniVoiceLang(picked.language) }
          : {}),
      };
    }),

  setSelectedLanguage: (lang) => set({ selectedLanguage: lang }),

  setPreset: (preset) =>
    set({
      preset,
      numStep: preset === "fast" ? 10 : preset === "balanced" ? 16 : 32,
    }),

  setNumStep: (numStep) => set({ numStep }),
  setSpeed: (speed) => set({ speed }),
  setGuidanceScale: (guidanceScale) => set({ guidanceScale }),
  setNormalizeText: (normalizeText) => set({ normalizeText }),
}));
