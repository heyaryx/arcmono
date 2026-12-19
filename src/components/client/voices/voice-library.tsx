"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  IoAdd,
  IoArrowForward,
  IoCheckmark,
  IoChevronDown,
  IoClose,
  IoPause,
  IoPlay,
  IoSearchOutline,
  IoSwapVerticalOutline,
  IoTrashOutline,
} from "react-icons/io5";

import {
  getLanguageName,
  LanguageSelector,
} from "@/components/client/language-selector";
import { useAudioStore } from "@/stores/audio-store";
import { toOmniVoiceLang, useVoiceStore } from "@/stores/voice-store";
import type { VoiceItem } from "@/types/services";

type SortMode = "default" | "name-asc" | "name-desc";

const SORT_OPTIONS: { id: SortMode; label: string }[] = [
  { id: "default", label: "Featured" },
  { id: "name-asc", label: "Name (A–Z)" },
  { id: "name-desc", label: "Name (Z–A)" },
];

function formatCategory(cat: string): string {
  return cat
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function VoiceLibrary({
  initialVoices,
}: {
  initialVoices: VoiceItem[];
}) {
  const router = useRouter();
  const storeVoices = useVoiceStore((state) => state.voices);
  const selectVoice = useVoiceStore((state) => state.selectVoice);
  const removeVoice = useVoiceStore((state) => state.removeVoice);

  const playAudio = useAudioStore((state) => state.playAudio);
  const currentAudio = useAudioStore((state) => state.currentAudio);
  const isPlaying = useAudioStore((state) => state.isPlaying);

  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "CUSTOM" | "SYSTEM">(
    "ALL",
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [languageFilter, setLanguageFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<SortMode>("default");
  const [sortOpen, setSortOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const sortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    }
    if (sortOpen) document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [sortOpen]);

  const voices = storeVoices.length > 0 ? storeVoices : initialVoices;

  const sourceCounts = useMemo(() => {
    let custom = 0;
    let system = 0;
    for (const v of voices) {
      if (v.variant === "CUSTOM") custom += 1;
      else system += 1;
    }
    return { all: voices.length, custom, system };
  }, [voices]);

  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of voices) {
      counts.set(v.category, (counts.get(v.category) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) =>
      a[0].localeCompare(b[0]),
    );
  }, [voices]);

  const languageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of voices) {
      const id = toOmniVoiceLang(v.language);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }, [voices]);

  const hasActiveFilters =
    query.trim() !== "" ||
    sourceFilter !== "ALL" ||
    categoryFilter !== "ALL" ||
    languageFilter !== "ALL" ||
    sortBy !== "default";

  const resetFilters = () => {
    setQuery("");
    setSourceFilter("ALL");
    setCategoryFilter("ALL");
    setLanguageFilter("ALL");
    setSortBy("default");
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = voices.filter((v) => {
      if (sourceFilter !== "ALL" && v.variant !== sourceFilter) return false;
      if (categoryFilter !== "ALL" && v.category !== categoryFilter) return false;
      if (
        languageFilter !== "ALL" &&
        toOmniVoiceLang(v.language) !== languageFilter
      ) {
        return false;
      }
      if (!q) return true;
      const langId = toOmniVoiceLang(v.language);
      const langName = getLanguageName(langId).toLowerCase();
      return (
        v.name.toLowerCase().includes(q) ||
        (v.description?.toLowerCase().includes(q) ?? false) ||
        v.language.toLowerCase().includes(q) ||
        langId.includes(q) ||
        langName.includes(q) ||
        v.category.toLowerCase().includes(q)
      );
    });

    if (sortBy === "name-asc") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === "name-desc") {
      return [...list].sort((a, b) => b.name.localeCompare(a.name));
    }
    return list;
  }, [voices, query, sourceFilter, categoryFilter, languageFilter, sortBy]);

  const customVoices = filtered.filter((v) => v.variant === "CUSTOM");
  const systemVoices = filtered.filter((v) => v.variant === "SYSTEM");

  const handlePreview = (voice: VoiceItem) => {
    playAudio({
      id: `preview-${voice.id}`,
      title: `${voice.name} — Voice Sample`,
      voiceId: voice.id,
      voiceName: voice.name,
      audioUrl: voice.audioUrl,
      createdAt: voice.variant === "CUSTOM" ? "Cloned voice" : "Arcmono voice",
      service: "mono_v1",
    });
  };

  const handleUseInTTS = (voice: VoiceItem) => {
    selectVoice("mono_v1", voice.id);
    router.push("/app/speech-synthesis/text-to-speech");
  };

  const handleDelete = async (voice: VoiceItem) => {
    try {
      setDeletingId(voice.id);
      const res = await fetch(`/api/voices/${voice.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to delete voice");
      }
      removeVoice(voice.id);
      toast.success(`Deleted "${voice.name}"`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete voice",
      );
    } finally {
      setDeletingId(null);
    }
  };

  const renderCard = (voice: VoiceItem) => {
    const isPreviewPlaying =
      isPlaying && currentAudio?.id === `preview-${voice.id}`;
    const langId = toOmniVoiceLang(voice.language);
    const langLabel = getLanguageName(langId);

    return (
      <div
        key={voice.id}
        className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-4 transition-all hover:border-gray-300 hover:shadow-sm"
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className="h-8 w-8 shrink-0 rounded-full"
                style={{ background: voice.gradientColors }}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="truncate text-sm font-semibold text-gray-900">
                    {voice.name}
                  </h3>
                  {voice.variant === "CUSTOM" && (
                    <span className="rounded-full bg-black px-1.5 py-0.5 text-[10px] font-medium text-white">
                      Cloned
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-gray-500">
                  <span>{langLabel}</span>
                  <span className="text-gray-300">·</span>
                  <span>{formatCategory(voice.category)}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handlePreview(voice)}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                isPreviewPlaying
                  ? "bg-black text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
              title={`Preview ${voice.name}`}
            >
              {isPreviewPlaying ? (
                <IoPause className="h-3.5 w-3.5" />
              ) : (
                <IoPlay className="ml-0.5 h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {voice.description && (
            <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-gray-500">
              {voice.description}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
          <button
            type="button"
            onClick={() => handleUseInTTS(voice)}
            className="inline-flex items-center gap-1 text-xs font-medium text-gray-900 hover:underline"
          >
            Use in Text to Speech
            <IoArrowForward className="h-3 w-3" />
          </button>

          {voice.variant === "CUSTOM" && (
            <button
              type="button"
              disabled={deletingId === voice.id}
              onClick={() => handleDelete(voice)}
              className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-red-600"
              title="Delete voice"
            >
              <IoTrashOutline className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const currentSortLabel =
    SORT_OPTIONS.find((s) => s.id === sortBy)?.label ?? "Featured";

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Primary Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          {/* Search Input */}
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <IoSearchOutline className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search voices, languages, styles..."
              className="h-9 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-8 text-xs text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-gray-400 hover:text-gray-700"
                aria-label="Clear search"
              >
                <IoClose className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Segmented Source Control */}
          <div className="inline-flex h-9 items-center rounded-xl border border-gray-200 bg-gray-50 p-0.5">
            {(
              [
                { id: "ALL", label: "All", count: sourceCounts.all },
                { id: "CUSTOM", label: "Cloned", count: sourceCounts.custom },
                { id: "SYSTEM", label: "Arcmono", count: sourceCounts.system },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceFilter(tab.id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-xs font-medium transition-all ${
                  sourceFilter === tab.id
                    ? "bg-white text-gray-900 shadow-xs"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] tabular-nums ${
                    sourceFilter === tab.id ? "text-gray-500" : "text-gray-400"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Searchable Language Filter Popover */}
          <div className="w-[185px]">
            <LanguageSelector
              value={languageFilter}
              onChange={setLanguageFilter}
              allowAll
              compact
              libraryCounts={languageCounts}
            />
          </div>

          {/* Custom Sort Dropdown */}
          <div ref={sortRef} className="relative">
            <button
              type="button"
              onClick={() => setSortOpen((o) => !o)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border bg-white px-3 text-xs font-medium text-gray-700 transition-colors ${
                sortOpen
                  ? "border-black ring-1 ring-black/5"
                  : "border-gray-200 hover:border-gray-300 hover:bg-gray-50/70"
              }`}
            >
              <IoSwapVerticalOutline className="h-3.5 w-3.5 text-gray-400" />
              <span>{currentSortLabel}</span>
              <IoChevronDown
                className={`h-3.5 w-3.5 text-gray-400 transition-transform ${
                  sortOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {sortOpen && (
              <div className="absolute right-0 z-20 mt-1.5 w-40 overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl">
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSortBy(opt.id);
                      setSortOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-gray-50 ${
                      sortBy === opt.id
                        ? "bg-gray-100 font-medium text-gray-900"
                        : "text-gray-700"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {sortBy === opt.id && (
                      <IoCheckmark className="h-3.5 w-3.5 text-black" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <Link
          href="/app/voice-clone"
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-black px-4 text-xs font-medium text-white transition-colors hover:bg-gray-800"
        >
          <IoAdd className="h-4 w-4" />
          Clone Voice
        </Link>
      </div>

      {/* Category Chips + Result Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("ALL")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              categoryFilter === "ALL"
                ? "bg-black text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            All Categories
          </button>

          {availableCategories.map(([cat, count]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                categoryFilter === cat
                  ? "bg-black text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              <span>{formatCategory(cat)}</span>
              <span
                className={`text-[10px] tabular-nums ${
                  categoryFilter === cat ? "text-gray-300" : "text-gray-400"
                }`}
              >
                {count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 text-xs text-gray-400">
          <span className="tabular-nums">
            Showing {filtered.length} of {voices.length}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-gray-600 underline-offset-2 hover:text-black hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Active Filter Chips (only when language/search/category narrowed) */}
      {(languageFilter !== "ALL" || query.trim() !== "") && (
        <div className="flex flex-wrap items-center gap-2">
          {languageFilter !== "ALL" && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs text-gray-700">
              <span>
                Language:{" "}
                <strong className="font-medium text-gray-900">
                  {getLanguageName(languageFilter)}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setLanguageFilter("ALL")}
                className="rounded-full p-0.5 text-gray-400 hover:bg-gray-200 hover:text-gray-800"
                aria-label="Remove language filter"
              >
                <IoClose className="h-3 w-3" />
              </button>
            </span>
          )}
          {query.trim() !== "" && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs text-gray-700">
              <span>
                Search:{" "}
                <strong className="font-medium text-gray-900">
                  &ldquo;{query.trim()}&rdquo;
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="rounded-full p-0.5 text-gray-400 hover:bg-gray-200 hover:text-gray-800"
                aria-label="Remove search filter"
              >
                <IoClose className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>
      )}

      {/* Custom Voices Section */}
      {sourceFilter !== "SYSTEM" && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">
              Your Cloned Voices ({customVoices.length})
            </h2>
          </div>

          {customVoices.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {customVoices.map(renderCard)}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50/70 px-6 py-8 text-center">
              <p className="text-sm font-medium text-gray-800">
                {hasActiveFilters
                  ? "No cloned voices match these filters"
                  : "No cloned voices yet"}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Upload or record a short sample in Voice Clone to add your own
                voice to mono1.
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-900 hover:bg-gray-100"
                >
                  Clear filters
                </button>
              ) : (
                <Link
                  href="/app/voice-clone"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-900 hover:bg-gray-100"
                >
                  <IoAdd className="h-3.5 w-3.5" />
                  Create your first voice
                </Link>
              )}
            </div>
          )}
        </section>
      )}

      {/* Built-in Voices Section */}
      {sourceFilter !== "CUSTOM" && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">
              Arcmono Voices ({systemVoices.length})
            </h2>
          </div>
          {systemVoices.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {systemVoices.map(renderCard)}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 py-10 text-center">
              <p className="text-sm font-medium text-gray-700">
                No Arcmono voices match your current filters
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2.5 text-xs font-medium text-gray-600 underline underline-offset-2 hover:text-black"
              >
                Reset all filters
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
