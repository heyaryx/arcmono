"use client";

import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  IoDownloadOutline,
  IoPause,
  IoPlay,
  IoTrashOutline,
} from "react-icons/io5";
import { useAudioStore } from "@/stores/audio-store";
import { useVoiceStore } from "@/stores/voice-store";
import type {
  HistoryItem as HistoryItemType,
  ServiceType,
  VoiceItem,
} from "@/types/services";

export function HistoryPanel({
  service,
  searchQuery,
  setSearchQuery,
  hoveredItem,
  setHoveredItem,
  historyItems,
}: {
  service: ServiceType;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  hoveredItem: string | null;
  setHoveredItem: (id: string | null) => void;
  historyItems?: HistoryItemType[];
}) {
  const router = useRouter();
  const { playAudio, currentAudio, isPlaying } = useAudioStore();
  const voices = useVoiceStore((state) => state.voices);

  const handlePlayHistoryItem = (item: HistoryItemType) => {
    if (item.audioUrl) {
      playAudio({
        id: item.id,
        title: item.title,
        voiceId: item.voiceId,
        voiceName: item.voiceName,
        audioUrl: item.audioUrl,
        createdAt: item.date,
        service: item.service ?? service,
      });
    }
  };

  const handleDeleteHistoryItem = async (item: HistoryItemType) => {
    try {
      const res = await fetch(`/api/audio/${item.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete clip");
      toast.success("Clip deleted");
      router.refresh();
    } catch {
      toast.error("Failed to delete clip");
    }
  };

  return (
    <div className="flex h-full w-full flex-col">
      <div className="w-full shrink-0">
        <div className="relative">
          <input
            type="text"
            placeholder="Search history..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
          />
        </div>
      </div>

      {historyItems && historyItems.length > 0 ? (
        <div className="mt-2 flex w-full flex-1 flex-col overflow-y-auto">
          {(() => {
            const filteredGroups = Object.entries(
              historyItems
                .filter((item) => {
                  const q = searchQuery.toLowerCase();
                  return (
                    item.title.toLowerCase().includes(q) ||
                    (item.voiceName?.toLowerCase().includes(q) ?? false) ||
                    (voices
                      .find((v) => v.id === item.voiceId)
                      ?.name.toLowerCase()
                      .includes(q) ??
                      false)
                  );
                })
                .reduce((groups: Record<string, HistoryItemType[]>, item) => {
                  const date = item.date;
                  if (!groups[date]) {
                    groups[date] = [];
                  }
                  groups[date]!.push(item);
                  return groups;
                }, {}),
            );

            return filteredGroups.length > 0 ? (
              filteredGroups.map(([date, items]) => (
                <div key={date}>
                  <div className="sticky top-0 z-10 my-2 flex w-full justify-center bg-white py-1">
                    <div className="rounded-full bg-gray-100 px-3 py-1 text-xs">
                      {date}
                    </div>
                  </div>

                  {items.map((item) => (
                    <HistoryItemRow
                      key={item.id}
                      item={item}
                      voices={voices}
                      isActive={currentAudio?.id === item.id}
                      isPlaying={isPlaying && currentAudio?.id === item.id}
                      hoveredItem={hoveredItem}
                      setHoveredItem={setHoveredItem}
                      onPlay={handlePlayHistoryItem}
                      onDelete={handleDeleteHistoryItem}
                    />
                  ))}
                </div>
              ))
            ) : (
              <p className="mt-8 text-center text-sm text-gray-500">
                No results found
              </p>
            );
          })()}
        </div>
      ) : (
        <div className="flex h-48 flex-col items-center justify-center text-center">
          <p className="mt-3 text-sm text-gray-500">No history items yet</p>
        </div>
      )}
    </div>
  );
}

function HistoryItemRow({
  item,
  voices,
  isActive,
  isPlaying,
  hoveredItem,
  setHoveredItem,
  onPlay,
  onDelete,
}: {
  item: HistoryItemType;
  voices: VoiceItem[];
  isActive: boolean;
  isPlaying: boolean;
  hoveredItem: string | null;
  setHoveredItem: (id: string | null) => void;
  onPlay: (item: HistoryItemType) => void;
  onDelete: (item: HistoryItemType) => void;
}) {
  const voiceUsed = voices.find((voice) => voice.id === item.voiceId);
  const voiceName = voiceUsed?.name ?? item.voiceName ?? "Voice";
  const gradientColors =
    voiceUsed?.gradientColors ??
    "linear-gradient(45deg, #8b5cf6, #ec4899, #ffffff, #3b82f6)";

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!item.audioUrl) return;
    const a = document.createElement("a");
    a.href = item.audioUrl;
    a.download = `${item.title || "arcmono-audio"}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      onMouseEnter={() => setHoveredItem(item.id)}
      onMouseLeave={() => setHoveredItem(null)}
      onClick={() => onPlay(item)}
      className={`relative flex cursor-pointer items-center rounded-lg p-3.5 transition-colors ${
        isActive ? "bg-gray-100" : "hover:bg-gray-50"
      }`}
    >
      <div className="flex w-full min-w-0 flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-medium text-gray-900">
            {item.title || "No title"}
          </p>
          <div
            className={`flex shrink-0 items-center gap-1 transition-opacity ${
              hoveredItem === item.id || isActive
                ? "opacity-100"
                : "opacity-100 md:opacity-0"
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlay(item);
              }}
              className="rounded-full p-1 hover:bg-gray-200"
              title={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? (
                <IoPause className="h-4 w-4" />
              ) : (
                <IoPlay className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="rounded-full p-1 hover:bg-gray-200"
              title="Download WAV"
            >
              <IoDownloadOutline className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(item);
              }}
              className="rounded-full p-1 text-gray-400 hover:bg-gray-200 hover:text-red-600"
              title="Delete clip"
            >
              <IoTrashOutline className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center space-x-1">
          <div
            className="flex h-3 w-3 items-center justify-center rounded-full"
            style={{ background: gradientColors }}
          />
          <span className="text-xs font-light text-gray-500">{voiceName}</span>
          <span className="text-xs font-light text-gray-500">·</span>
          <span className="text-xs font-light text-gray-500">
            {item.time || "now"}
          </span>
        </div>
      </div>
    </div>
  );
}
