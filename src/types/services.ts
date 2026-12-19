export type ServiceType = "mono_v1" | "voice_clone" | "voice_library";

export interface VoiceItem {
  id: string;
  name: string;
  description: string | null;
  category: string;
  language: string;
  variant: "SYSTEM" | "CUSTOM";
  gradientColors: string;
  audioUrl: string;
  refText?: string | null;
}

export interface HistoryItem {
  id: string;
  title: string;
  voiceId: string | null;
  voiceName: string | null;
  audioUrl: string | null;
  time: string;
  date: string;
  service: ServiceType;
  createdAt: string;
}
