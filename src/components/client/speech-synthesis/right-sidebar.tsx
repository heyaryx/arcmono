"use client";

import { useEffect, useState } from "react";
import { IoChevronDown, IoChevronUp, IoClose } from "react-icons/io5";
import { useUIStore } from "@/stores/ui-store";
import {
  type QualityPreset,
  toOmniVoiceLang,
  useVoiceStore,
} from "@/stores/voice-store";
import type { HistoryItem, ServiceType } from "@/types/services";
import { getLanguageName, LanguageSelector } from "../language-selector";
import { VoiceSelector } from "../voice-selector";
import { HistoryPanel } from "./history-panel";

export function SpeechSidebar({
  service,
  historyItems,
}: {
  service: ServiceType;
  historyItems?: HistoryItem[];
}) {
  const {
    activeTab,
    setActiveTab,
    isMobileMenuOpen,
    toggleMobileMenu,
    isMobileScreen,
  } = useUIStore();

  const getSelectedVoice = useVoiceStore((state) => state.getSelectedVoice);
  const selectedLanguage = useVoiceStore((state) => state.selectedLanguage);
  const setSelectedLanguage = useVoiceStore(
    (state) => state.setSelectedLanguage,
  );
  const preset = useVoiceStore((state) => state.preset);
  const setPreset = useVoiceStore((state) => state.setPreset);
  const numStep = useVoiceStore((state) => state.numStep);
  const setNumStep = useVoiceStore((state) => state.setNumStep);
  const speed = useVoiceStore((state) => state.speed);
  const setSpeed = useVoiceStore((state) => state.setSpeed);
  const guidanceScale = useVoiceStore((state) => state.guidanceScale);
  const setGuidanceScale = useVoiceStore((state) => state.setGuidanceScale);
  const normalizeText = useVoiceStore((state) => state.normalizeText);
  const setNormalizeText = useVoiceStore((state) => state.setNormalizeText);

  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [engineReady, setEngineReady] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const res = await fetch("/api/engine/health", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { ready?: boolean };
        if (active) setEngineReady(Boolean(data.ready));
      } catch {
        if (active) setEngineReady(false);
      }
    };
    checkHealth();
    const id = setInterval(checkHealth, 15_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const selectedVoice = getSelectedVoice(service);
  const voiceLangId = toOmniVoiceLang(selectedVoice?.language);

  const presets: { id: QualityPreset; label: string; sub: string }[] = [
    { id: "fast", label: "Fast", sub: "10 steps" },
    { id: "balanced", label: "Balanced", sub: "16 steps" },
    { id: "studio", label: "Studio", sub: "32 steps" },
  ];

  const renderContent = () => (
    <>
      <div className="relative mb-6 flex">
        <div className="absolute bottom-0 left-0 right-0 border-b border-gray-200" />
        <button
          onClick={() => setActiveTab("settings")}
          className={`relative z-10 mr-4 pb-2 text-sm transition-colors duration-200 ${activeTab === "settings" ? "border-b-2 border-black text-black" : "text-gray-500 hover:text-gray-700"}`}
        >
          Settings
        </button>
        <button
          onClick={() => setActiveTab("history")}
          className={`relative z-10 mr-4 pb-2 text-sm transition-colors duration-200 ${activeTab === "history" ? "border-b-2 border-black text-black" : "text-gray-500 hover:text-gray-700"}`}
        >
          History
        </button>
      </div>
      <div className="flex-1 overflow-y-auto pr-1 transition-opacity duration-200">
        {activeTab === "settings" ? (
          <div className="space-y-5">
            <div>
              <h2 className="mb-2 text-sm font-medium text-gray-800">Voice</h2>
              <VoiceSelector service={service} />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-medium text-gray-800">Language</h2>
                {selectedLanguage !== voiceLangId && (
                  <button
                    type="button"
                    onClick={() => setSelectedLanguage(voiceLangId)}
                    className="text-[11px] font-medium text-gray-500 hover:text-black hover:underline"
                  >
                    Reset to {getLanguageName(voiceLangId)}
                  </button>
                )}
              </div>
              <LanguageSelector
                value={selectedLanguage}
                onChange={setSelectedLanguage}
                defaultLanguageId={voiceLangId}
              />
              <p className="mt-1.5 text-xs text-gray-400">
                {selectedLanguage !== voiceLangId
                  ? `Cross-lingual mode · ${selectedVoice?.name ?? "Voice"} default is ${getLanguageName(voiceLangId)}`
                  : `Default for ${selectedVoice?.name ?? "voice"}: ${getLanguageName(voiceLangId)}`}
              </p>
            </div>

            <div>
              <h2 className="mb-2 text-sm font-medium text-gray-800">
                Quality Preset
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={`flex flex-col items-center rounded-xl border px-2 py-2 text-center transition-colors ${
                      preset === p.id
                        ? "border-black bg-black text-white"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <span className="text-xs font-medium">{p.label}</span>
                    <span
                      className={`text-[10px] ${preset === p.id ? "text-gray-300" : "text-gray-400"}`}
                    >
                      {p.sub}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-gray-200">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <span>Advanced Settings</span>
                {showAdvanced ? (
                  <IoChevronUp className="h-4 w-4 text-gray-400" />
                ) : (
                  <IoChevronDown className="h-4 w-4 text-gray-400" />
                )}
              </button>

              {showAdvanced && (
                <div className="space-y-4 border-t border-gray-100 px-3 py-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-gray-600">Diffusion Steps</span>
                      <span className="font-medium tabular-nums">
                        {numStep}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={32}
                      step={2}
                      value={numStep}
                      onChange={(e) => setNumStep(Number(e.target.value))}
                      className="w-full accent-black"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-gray-600">Speaking Speed</span>
                      <span className="font-medium tabular-nums">
                        {speed.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.5}
                      step={0.05}
                      value={speed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      className="w-full accent-black"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-gray-600">Guidance Scale</span>
                      <span className="font-medium tabular-nums">
                        {guidanceScale.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.0}
                      max={4.0}
                      step={0.2}
                      value={guidanceScale}
                      onChange={(e) => setGuidanceScale(Number(e.target.value))}
                      className="w-full accent-black"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center justify-between text-xs text-gray-700">
                    <span>Normalize numbers &amp; dates</span>
                    <input
                      type="checkbox"
                      checked={normalizeText}
                      onChange={(e) => setNormalizeText(e.target.checked)}
                      className="h-4 w-4 accent-black"
                    />
                  </label>
                </div>
              )}
            </div>

            <div>
              <h2 className="mb-2 text-sm font-medium text-gray-800">Model</h2>
              <div className="rounded-xl border border-gray-200 px-3 py-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">mono1</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        engineReady === true
                          ? "bg-emerald-500"
                          : engineReady === false
                            ? "bg-amber-400"
                            : "bg-gray-400"
                      }`}
                    />
                    {engineReady === true
                      ? "Ready"
                      : engineReady === false
                        ? "Warming up"
                        : "v1.0"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  High-fidelity neural speech &amp; zero-shot voice cloning.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <HistoryPanel
            service={service}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            hoveredItem={hoveredItem}
            setHoveredItem={setHoveredItem}
            historyItems={historyItems}
          />
        )}
      </div>
    </>
  );

  return (
    <>
      <div className="hidden h-full w-[350px] flex-col border-l border-gray-200 bg-white p-5 md:flex lg:w-[440px]">
        {renderContent()}
      </div>

      {/* Mobile menu overlay */}
      {isMobileScreen && isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50"
          onClick={toggleMobileMenu}
        />
      )}

      <div
        className={`fixed inset-x-0 bottom-0 z-50 transform transition-transform duration-300 ease-in-out lg:hidden ${isMobileMenuOpen ? "translate-y-0" : "translate-y-full"}`}
      >
        <div className="flex max-h-[80vh] flex-col overflow-y-auto rounded-t-xl bg-white p-5 shadow-lg">
          <div className="mb-4 flex items-center justify-end">
            <button onClick={toggleMobileMenu}>
              <IoClose className="h-4 w-4" />
            </button>
          </div>
          {renderContent()}
        </div>
      </div>
    </>
  );
}
