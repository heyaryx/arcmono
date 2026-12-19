"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  IoCheckmark,
  IoChevronDown,
  IoClose,
  IoGlobeOutline,
  IoSearchOutline,
} from "react-icons/io5";
import languagesData from "@/data/languages.json";

export interface LanguageEntry {
  rank: number;
  name: string;
  id: string;
  iso639_3: string;
  durationHours: number;
}

export const ALL_LANGUAGES = languagesData as LanguageEntry[];

export const LANG_BY_ID = new Map<string, LanguageEntry>(
  ALL_LANGUAGES.map((l) => [l.id, l]),
);

const POPULAR_LANG_IDS = [
  "en",
  "ne",
  "hi",
  "es",
  "zh",
  "yue",
  "ja",
  "ko",
  "fr",
  "de",
  "ar",
  "pt",
  "ru",
  "it",
  "tr",
  "id",
  "vi",
  "th",
  "bn",
  "ur",
];

const POPULAR_LANGUAGES: LanguageEntry[] = POPULAR_LANG_IDS.map((id) =>
  LANG_BY_ID.get(id),
).filter((l): l is LanguageEntry => Boolean(l));

export function getLanguageName(langIdOrLocale?: string | null): string {
  if (!langIdOrLocale) return "English";
  const normalized = langIdOrLocale.trim().toLowerCase();
  const direct = LANG_BY_ID.get(normalized);
  if (direct) return direct.name;
  const base = normalized.split(/[-_]/)[0] ?? "";
  return LANG_BY_ID.get(base)?.name ?? langIdOrLocale;
}

export interface LanguageSelectorProps {
  value: string;
  onChange: (langId: string) => void;
  defaultLanguageId?: string;
  allowAll?: boolean;
  libraryCounts?: Record<string, number>;
  compact?: boolean;
  align?: "left" | "right";
}

interface FlatOption {
  id: string;
  name: string;
  code?: string;
  badge?: string;
  section: string;
}

export function LanguageSelector({
  value,
  onChange,
  defaultLanguageId,
  allowAll = false,
  libraryCounts,
  compact = false,
  align = "left",
}: LanguageSelectorProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [open]);

  const selectedEntry = useMemo(() => {
    if (allowAll && value === "ALL") return null;
    return LANG_BY_ID.get(value) ?? LANG_BY_ID.get("en")!;
  }, [allowAll, value]);

  const { sections, flatOptions } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const grouped: { title: string; items: FlatOption[] }[] = [];

    if (q) {
      const matches = ALL_LANGUAGES.filter(
        (l) =>
          l.name.toLowerCase().includes(q) ||
          l.id.toLowerCase().includes(q) ||
          l.iso639_3.toLowerCase().includes(q),
      );
      if (matches.length > 0) {
        grouped.push({
          title: `Matching (${matches.length})`,
          items: matches.map((l) => ({
            id: l.id,
            name: l.name,
            code: l.id,
            badge:
              libraryCounts && libraryCounts[l.id]
                ? `${libraryCounts[l.id]}`
                : defaultLanguageId === l.id
                  ? "Default"
                  : undefined,
            section: "search",
          })),
        });
      }
    } else {
      const used = new Set<string>();

      if (allowAll) {
        grouped.push({
          title: "",
          items: [
            {
              id: "ALL",
              name: "All Languages",
              badge: `${ALL_LANGUAGES.length}`,
              section: "all",
            },
          ],
        });
      }

      if (libraryCounts) {
        const libEntries = Object.entries(libraryCounts)
          .filter(([, count]) => count > 0)
          .map(([id, count]) => ({
            lang: LANG_BY_ID.get(id),
            id,
            count,
          }))
          .sort((a, b) => b.count - a.count);

        if (libEntries.length > 0) {
          grouped.push({
            title: "In Your Library",
            items: libEntries.map(({ lang, id, count }) => {
              used.add(id);
              return {
                id,
                name: lang?.name ?? id,
                code: id,
                badge: `${count} ${count === 1 ? "voice" : "voices"}`,
                section: "library",
              };
            }),
          });
        }
      }

      if (defaultLanguageId && !used.has(defaultLanguageId)) {
        const def = LANG_BY_ID.get(defaultLanguageId);
        if (def) {
          used.add(def.id);
          grouped.push({
            title: "Voice Default",
            items: [
              {
                id: def.id,
                name: def.name,
                code: def.id,
                badge: "Default",
                section: "default",
              },
            ],
          });
        }
      }

      const popularItems = POPULAR_LANGUAGES.filter((l) => !used.has(l.id)).map(
        (l) => {
          used.add(l.id);
          return {
            id: l.id,
            name: l.name,
            code: l.id,
            section: "popular",
          };
        },
      );
      if (popularItems.length > 0) {
        grouped.push({
          title: "Popular",
          items: popularItems,
        });
      }

      const rest = ALL_LANGUAGES.filter((l) => !used.has(l.id)).map((l) => ({
        id: l.id,
        name: l.name,
        code: l.id,
        section: "all-languages",
      }));
      grouped.push({
        title: `All Languages (${ALL_LANGUAGES.length})`,
        items: rest,
      });
    }

    const flat = grouped.flatMap((g) => g.items);
    return { sections: grouped, flatOptions: flat };
  }, [search, allowAll, libraryCounts, defaultLanguageId]);

  const selectOption = (id: string) => {
    onChange(id);
    setOpen(false);
    setSearch("");
    setActiveIndex(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        flatOptions.length > 0 ? Math.min(prev + 1, flatOptions.length - 1) : 0,
      );
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
      return;
    }
    if (e.key === "Enter" && flatOptions[activeIndex]) {
      e.preventDefault();
      selectOption(flatOptions[activeIndex]!.id);
    }
  };

  let runningIndex = -1;

  return (
    <div
      ref={containerRef}
      className="relative"
      onKeyDown={handleKeyDown}
    >
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          setActiveIndex(0);
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white text-left transition-colors focus:border-black focus:outline-none ${
          open
            ? "border-black ring-1 ring-black/5"
            : "border-gray-200 hover:border-gray-300 hover:bg-gray-50/70"
        } ${compact ? "h-9 px-3 text-xs font-medium" : "px-3 py-2 text-sm"}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <IoGlobeOutline
            className={`shrink-0 text-gray-400 ${compact ? "h-3.5 w-3.5" : "h-4 w-4"}`}
          />
          {selectedEntry ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-gray-900">
                {selectedEntry.name}
              </span>
              <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-gray-500">
                {selectedEntry.id}
              </span>
            </span>
          ) : (
            <span className="truncate text-gray-700">All Languages</span>
          )}
        </span>
        <IoChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-gray-400 transition-transform duration-150 ${
            open ? "rotate-180 text-gray-700" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute z-30 mt-1.5 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl ${
            compact ? "w-72" : "left-0 right-0"
          } ${align === "right" ? "right-0" : "left-0"}`}
        >
          {/* Search Input */}
          <div className="border-b border-gray-100 p-2">
            <div className="relative">
              <IoSearchOutline className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder={`Search ${ALL_LANGUAGES.length} languages or ISO code...`}
                className="w-full rounded-lg border border-gray-200 bg-gray-50/70 py-1.5 pl-8 pr-7 text-xs text-gray-900 placeholder:text-gray-400 focus:border-black focus:bg-white focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setActiveIndex(0);
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-gray-400 hover:text-gray-700"
                  aria-label="Clear search"
                >
                  <IoClose className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Options List */}
          <div
            ref={listRef}
            role="listbox"
            className="max-h-72 overflow-y-auto py-1"
          >
            {flatOptions.length === 0 ? (
              <div className="px-3 py-6 text-center">
                <p className="text-xs font-medium text-gray-600">
                  No language found
                </p>
                <p className="mt-0.5 text-[11px] text-gray-400">
                  Try a language name or ISO code like &ldquo;ne&rdquo;,
                  &ldquo;hi&rdquo;, or &ldquo;jpn&rdquo;
                </p>
              </div>
            ) : (
              sections.map((section) => (
                <div key={section.title || "top"}>
                  {section.title && (
                    <div className="sticky top-0 z-10 bg-white/95 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400 backdrop-blur-sm">
                      {section.title}
                    </div>
                  )}
                  {section.items.map((item) => {
                    runningIndex += 1;
                    const idx = runningIndex;
                    const isSelected = item.id === value;
                    const isHighlighted = idx === activeIndex;
                    return (
                      <button
                        key={`${item.section}-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => selectOption(item.id)}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs transition-colors ${
                          isSelected
                            ? "bg-gray-100 font-medium text-gray-900"
                            : isHighlighted
                              ? "bg-gray-50 text-gray-900"
                              : "text-gray-700"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                            {isSelected && (
                              <IoCheckmark className="h-3.5 w-3.5 text-black" />
                            )}
                          </span>
                          <span className="truncate">{item.name}</span>
                          {item.badge && (
                            <span className="shrink-0 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-normal text-gray-500">
                              {item.badge}
                            </span>
                          )}
                        </span>
                        {item.code && (
                          <span className="ml-2 shrink-0 font-mono text-[10px] text-gray-400">
                            {item.code}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50/70 px-3 py-1.5 text-[10px] text-gray-400">
            <span>
              {search
                ? `${flatOptions.length} of ${ALL_LANGUAGES.length} languages`
                : `${ALL_LANGUAGES.length} supported languages`}
            </span>
            <span>↑↓ navigate · ↵ select</span>
          </div>
        </div>
      )}
    </div>
  );
}
