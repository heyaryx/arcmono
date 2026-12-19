"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  IoCheckmark,
  IoChevronDown,
  IoClose,
  IoPause,
  IoPlay,
  IoSearchOutline,
} from "react-icons/io5";
import { getLanguageName } from "@/components/client/language-selector";
import { useAudioStore } from "@/stores/audio-store";
import { toOmniVoiceLang, useVoiceStore } from "@/stores/voice-store";
import type { ServiceType, VoiceItem } from "@/types/services";

export function VoiceSelector({ service }: { service: ServiceType }) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"ALL" | "CUSTOM" | "SYSTEM">("ALL");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const voices = useVoiceStore((state) => state.voices);
  const getSelectedVoice = useVoiceStore((state) => state.getSelectedVoice);
  const selectVoice = useVoiceStore((state) => state.selectVoice);
  const playAudio = useAudioStore((state) => state.playAudio);
  const currentAudio = useAudioStore((state) => state.currentAudio);
  const isPlaying = useAudioStore((state) => state.isPlaying);

  const selectedVoice = getSelectedVoice(service);

  const counts = useMemo(() => {
    let custom = 0;
    let system = 0;
    for (const v of voices) {
      if (v.variant === "CUSTOM") custom += 1;
      else system += 1;
    }
    return { all: voices.length, custom, system };
  }, [voices]);

  const filteredVoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return voices.filter((v) => {
      if (filter !== "ALL" && v.variant !== filter) return false;
      if (!q) return true;
      const langId = toOmniVoiceLang(v.language);
      const langName = getLanguageName(langId).toLowerCase();
      return (
        v.name.toLowerCase().includes(q) ||
        (v.description?.toLowerCase().includes(q) ?? false) ||
        v.category.toLowerCase().includes(q) ||
        v.language.toLowerCase().includes(q) ||
        langId.includes(q) ||
        langName.includes(q)
      );
    });
  }, [voices, filter, search]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      requestAnimationFrame(() => searchRef.current?.focus());
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handlePreview = (e: React.MouseEvent, voice: VoiceItem) => {
    e.stopPropagation();
    playAudio({
      id: `preview-${voice.id}`,
      title: `${voice.name} — Voice Preview`,
      voiceId: voice.id,
      voiceName: voice.name,
      audioUrl: voice.audioUrl,
      createdAt: "Voice sample",
      service,
    });
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        className={`flex w-full items-center justify-between rounded-xl border bg-white px-3 py-2 text-left transition-colors ${
          isOpen
            ? "border-black ring-1 ring-black/5"
            : "border-gray-200 hover:border-gray-300 hover:bg-gray-50/70"
        }`}
      >
        <div className="flex min-w-0 items-center">
          <div
            className="relative mr-2.5 flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-full"
            style={{
              background:
                selectedVoice?.gradientColors ??
                "linear-gradient(45deg, #8b5cf6, #ec4899, #ffffff, #3b82f6)",
            }}
          />
          <span className="truncate text-sm font-medium text-gray-900">
            {selectedVoice?.name ?? "No voice selected"}
          </span>
          {selectedVoice?.language && (
            <span className="ml-2 shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500">
              {getLanguageName(toOmniVoiceLang(selectedVoice.language))}
            </span>
          )}
        </div>
        <IoChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-gray-400 transition-transform duration-150 ${
            isOpen ? "rotate-180 text-gray-700" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 z-20 mt-1.5 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
          <div className="space-y-2 border-b border-gray-100 p-2">
            <div className="relative">
              <IoSearchOutline className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search voices, languages, styles..."
                className="w-full rounded-lg border border-gray-200 bg-gray-50/70 py-1.5 pl-8 pr-7 text-xs text-gray-900 placeholder:text-gray-400 focus:border-black focus:bg-white focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    searchRef.current?.focus();
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-gray-400 hover:text-gray-700"
                  aria-label="Clear search"
                >
                  <IoClose className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-gray-100 p-0.5">
              {(
                [
                  { id: "ALL", label: "All", count: counts.all },
                  { id: "CUSTOM", label: "Cloned", count: counts.custom },
                  { id: "SYSTEM", label: "Arcmono", count: counts.system },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition-all ${
                    filter === tab.id
                      ? "bg-white text-gray-900 shadow-xs"
                      : "text-gray-500 hover:text-gray-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[10px] tabular-nums text-gray-400">
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto py-1">
            {filteredVoices.length === 0 ? (
              <p className="py-5 text-center text-xs text-gray-400">
                No matching voices
              </p>
            ) : (
              filteredVoices.map((voice) => {
                const isPreviewPlaying =
                  isPlaying && currentAudio?.id === `preview-${voice.id}`;
                const isSelected = voice.id === selectedVoice?.id;
                return (
                  <div
                    key={voice.id}
                    className={`flex items-center justify-between px-3 py-2 transition-colors hover:cursor-pointer hover:bg-gray-50 ${
                      isSelected ? "bg-gray-100/80" : ""
                    }`}
                    onClick={() => {
                      selectVoice(service, voice.id);
                      setIsOpen(false);
                    }}
                  >
                    <div className="flex min-w-0 items-center">
                      <div
                        className="relative mr-2.5 flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-full"
                        style={{ background: voice.gradientColors }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p
                            className={`truncate text-xs ${
                              isSelected
                                ? "font-semibold text-gray-900"
                                : "font-medium text-gray-800"
                            }`}
                          >
                            {voice.name}
                          </p>
                          {voice.variant === "CUSTOM" && (
                            <span className="rounded-full bg-black px-1.5 py-0.5 text-[9px] font-medium text-white">
                              Cloned
                            </span>
                          )}
                          <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-normal text-gray-500">
                            {getLanguageName(toOmniVoiceLang(voice.language))}
                          </span>
                        </div>
                        {voice.description && (
                          <p className="truncate text-[11px] font-normal text-gray-400">
                            {voice.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="ml-2 flex shrink-0 items-center gap-1">
                      {isSelected && (
                        <IoCheckmark className="h-3.5 w-3.5 text-black" />
                      )}
                      <button
                        type="button"
                        onClick={(e) => handlePreview(e, voice)}
                        className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                          isPreviewPlaying
                            ? "bg-black text-white"
                            : "text-gray-500 hover:bg-gray-200 hover:text-black"
                        }`}
                        title={`Preview ${voice.name}`}
                      >
                        {isPreviewPlaying ? (
                          <IoPause className="h-3 w-3" />
                        ) : (
                          <IoPlay className="ml-0.5 h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
