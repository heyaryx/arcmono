import { prisma } from "@/lib/db";
import type { HistoryItem, ServiceType, VoiceItem } from "@/types/services";

export async function getHistoryItems(
  service: ServiceType,
  userId: string,
): Promise<HistoryItem[]> {
  const clips = await prisma.audioClip.findMany({
    where: {
      userId,
      service,
      audioPath: { not: null },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return clips.map((clip) => {
    const created = new Date(clip.createdAt);
    return {
      id: clip.id,
      title: clip.title,
      voiceId: clip.voiceId,
      voiceName: clip.voiceName,
      audioUrl: clip.audioPath ? `/api/audio/${clip.id}` : null,
      time: created.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      date: created.toLocaleDateString([], {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      service: clip.service as ServiceType,
      createdAt: created.toLocaleDateString(),
    };
  });
}

export async function getVoicesList(userId: string): Promise<VoiceItem[]> {
  const voices = await prisma.voice.findMany({
    where: {
      OR: [{ variant: "SYSTEM" }, { variant: "CUSTOM", userId }],
    },
    orderBy: [{ variant: "asc" }, { createdAt: "desc" }, { name: "asc" }],
  });

  return voices.map((v) => ({
    id: v.id,
    name: v.name,
    description: v.description,
    category: v.category,
    language: v.language,
    variant: v.variant,
    gradientColors: v.gradientColors,
    audioUrl: `/api/voices/${v.id}`,
    refText: v.refText,
  }));
}
