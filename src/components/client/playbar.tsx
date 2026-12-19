"use client";

import { useEffect } from "react";
import {
  IoChevronDown,
  IoDownloadOutline,
  IoPause,
  IoPlay,
  IoTimeOutline,
} from "react-icons/io5";
import { RiForward10Fill, RiReplay10Fill } from "react-icons/ri";
import { useAudioStore } from "@/stores/audio-store";
import { useVoiceStore } from "@/stores/voice-store";
import { audioManager } from "@/utils/audio-manager";

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function Playbar() {
  const {
    currentAudio,
    isPlaybarOpen,
    isPlaying,
    progress,
    duration,
    togglePlaybar,
    togglePlayPause,
    seekToPercent,
    skipForward,
    skipBackward,
    downloadAudio,
    setIsPlaying,
    setProgress,
    setDuration,
  } = useAudioStore();

  const voices = useVoiceStore((state) => state.voices);

  useEffect(() => {
    if (!currentAudio) return;

    const audio = audioManager.initialize();
    if (!audio) return;

    const handleTimeUpdate = () => {
      setProgress(audioManager.getProgress());
    };

    const handleLoadedMetadata = () => {
      setDuration(formatTime(audioManager.getDuration()));
    };

    const handleEnded = () => {
      setIsPlaying(false);
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("ended", handleEnded);
    };
  }, [currentAudio, setDuration, setIsPlaying, setProgress]);

  const voice = voices.find((v) => v.id === currentAudio?.voiceId);
  const voiceName = voice?.name ?? currentAudio?.voiceName;

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    seekToPercent(pct);
  };

  return (
    <>
      {!isPlaybarOpen && (
        <div
          onClick={togglePlaybar}
          className="absolute bottom-2 left-1/2 z-10 -translate-x-1/2 transform cursor-pointer"
        >
          <div className="flex h-1 w-96 items-center rounded-full bg-gray-300">
            <div
              className="h-1 rounded-full bg-black"
              style={{ width: `${progress === 0 ? 100 : progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="relative border-t border-gray-200 bg-white shadow-md">
        <div className="absolute left-0 top-0 h-0.5 w-full bg-gray-200 md:hidden">
          <div
            className="absolute h-0.5 bg-black"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div
          className="overflow-hidden transition-all duration-300 ease-in-out"
          style={{
            height: isPlaybarOpen ? "80px" : "0px",
          }}
        >
          <div className="hidden h-full md:grid md:grid-cols-[25%_50%_25%]">
            {/* Left section */}
            <div className="flex items-center px-4">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="max-w-xs truncate text-sm">
                  {currentAudio?.title}
                </p>
                <div className="flex items-center text-xs text-gray-400">
                  {voiceName && (
                    <div className="flex items-center">
                      <div
                        className="mr-1 flex h-3 w-3 items-center justify-center rounded-full"
                        style={{
                          background:
                            voice?.gradientColors ??
                            "linear-gradient(45deg, #8b5cf6, #ec4899, #ffffff, #3b82f6)",
                        }}
                      />
                      <span>{voiceName}</span>
                      <span className="mx-1">·</span>
                    </div>
                  )}

                  <div className="flex items-center">
                    <IoTimeOutline className="mr-1 h-3 w-3" />
                    <span>{currentAudio?.createdAt || "Just now"}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Center section */}
            <div className="flex flex-col items-center justify-center">
              <div className="flex items-center space-x-3">
                <button
                  onClick={skipBackward}
                  className="rounded-full p-2 hover:bg-gray-100"
                >
                  <RiReplay10Fill className="h-5 w-5" />
                </button>
                <button
                  onClick={togglePlayPause}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-black text-white"
                >
                  {isPlaying ? (
                    <IoPause className="h-5 w-5" />
                  ) : (
                    <IoPlay className="ml-0.5 h-5 w-5" />
                  )}
                </button>
                <button
                  onClick={skipForward}
                  className="rounded-full p-2 hover:bg-gray-100"
                >
                  <RiForward10Fill className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-1 flex w-full items-center">
                <span className="mr-2 text-xs text-gray-400">
                  {formatTime(audioManager.getCurrentTime())}
                </span>
                <div
                  className="relative flex-1 cursor-pointer py-1"
                  onClick={handleScrub}
                >
                  <div className="h-1 rounded-full bg-gray-200">
                    <div
                      className="h-1 rounded-full bg-black"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
                <span className="ml-2 text-xs text-gray-400">{duration}</span>
              </div>
            </div>

            {/* Right section */}
            <div className="flex items-center justify-end gap-4 px-6">
              <button
                onClick={downloadAudio}
                className="rounded-full p-1.5 hover:bg-gray-100"
                title="Download WAV"
              >
                <IoDownloadOutline className="h-5 w-5" />
              </button>
              <button
                onClick={togglePlaybar}
                className="rounded-full p-1.5 hover:bg-gray-100"
                title="Minimize player"
              >
                <IoChevronDown className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Mobile view */}
          <div className="flex h-full md:hidden">
            <div className="flex flex-1 items-center px-4">
              <div className="flex w-full min-w-0 flex-col gap-1">
                <p className="truncate text-sm">{currentAudio?.title}</p>

                <div className="flex items-center text-xs text-gray-400">
                  {voiceName && (
                    <div className="flex items-center">
                      <div
                        className="mr-1 flex h-3 w-3 items-center justify-center rounded-full"
                        style={{
                          background:
                            voice?.gradientColors ??
                            "linear-gradient(45deg, #8b5cf6, #ec4899, #ffffff, #3b82f6)",
                        }}
                      />
                      <span>{voiceName}</span>
                      <span className="mx-1">·</span>
                    </div>
                  )}
                  <div className="flex items-center">
                    <IoTimeOutline className="mr-1 h-3 w-3" />
                    <span>{currentAudio?.createdAt || "Just now"}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 px-4">
              <button
                onClick={downloadAudio}
                className="rounded-full p-1.5 hover:bg-gray-100"
              >
                <IoDownloadOutline className="h-5 w-5" />
              </button>
              <button
                onClick={togglePlayPause}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black text-white"
              >
                {isPlaying ? (
                  <IoPause className="h-5 w-5" />
                ) : (
                  <IoPlay className="ml-0.5 h-5 w-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
