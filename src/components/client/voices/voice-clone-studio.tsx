"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  IoCloudUploadOutline,
  IoMicOutline,
  IoPause,
  IoPlay,
  IoStop,
  IoTrashOutline,
} from "react-icons/io5";

import { useVoiceStore } from "@/stores/voice-store";
import type { VoiceItem } from "@/types/services";
import { LanguageSelector } from "../language-selector";

export function VoiceCloneStudio() {
  const router = useRouter();
  const addVoice = useVoiceStore((state) => state.addVoice);
  const selectVoice = useVoiceStore((state) => state.selectVoice);

  const [mode, setMode] = useState<"upload" | "record">("upload");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const [name, setName] = useState("");
  const [language, setLanguage] = useState("en");
  const [refText, setRefText] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    };
  }, [previewUrl]);

  const setSampleFile = (file: File | null) => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      setIsPlayingPreview(false);
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    if (!file) {
      setAudioFile(null);
      setPreviewUrl(null);
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      toast.error("File is too large. Max size is 20MB.");
      return;
    }

    setAudioFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const recordedFile = new File([blob], "recorded-voice.webm", {
          type: blob.type,
        });
        setSampleFile(recordedFile);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      toast.error("Microphone permission denied or unavailable.");
    }
  };

  const stopRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const togglePreview = () => {
    if (!previewUrl) return;
    if (!previewAudioRef.current) {
      const el = new Audio(previewUrl);
      el.onended = () => setIsPlayingPreview(false);
      previewAudioRef.current = el;
    }
    if (previewAudioRef.current.src !== previewUrl) {
      previewAudioRef.current.src = previewUrl;
    }
    if (isPlayingPreview) {
      previewAudioRef.current.pause();
      setIsPlayingPreview(false);
    } else {
      previewAudioRef.current.play().catch(() => {});
      setIsPlayingPreview(true);
    }
  };

  const canSubmit =
    Boolean(audioFile) &&
    name.trim().length > 0 &&
    refText.trim().length >= 3 &&
    language.trim().length > 0 &&
    !submitting;

  const handleSubmit = async () => {
    if (!audioFile) {
      toast.error("Please upload or record a voice sample.");
      return;
    }
    if (!name.trim()) {
      toast.error("Please enter a name for your voice.");
      return;
    }
    if (refText.trim().length < 3) {
      toast.error(
        "Please enter what the recording says so mono1 can clone it accurately.",
      );
      return;
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("audio", audioFile);
      formData.append("name", name.trim());
      formData.append("language", language);
      formData.append("refText", refText.trim());
      formData.append("category", "CUSTOM");
      if (description.trim()) {
        formData.append("description", description.trim());
      }

      const res = await fetch("/api/voices/create", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        voice?: VoiceItem;
        error?: string;
      };

      if (!res.ok || !data.voice) {
        throw new Error(data.error || "Failed to clone voice");
      }

      addVoice(data.voice);
      selectVoice("mono_v1", data.voice.id);
      toast.success(`"${data.voice.name}" added to your Voice Library!`);
      router.push("/app/voices");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create voice",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="-mx-6 -my-5 flex h-[calc(100%+2.5rem)] flex-col md:flex-row">
      {/* Main Left Canvas — Full-bleed like Text to Speech */}
      <div className="flex flex-1 flex-col justify-between px-6 py-5">
        <div className="flex flex-1 flex-col items-center justify-center py-6">
          {/* Source mode pills */}
          <div className="mb-6 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode("upload")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors ${
                mode === "upload"
                  ? "bg-black text-white"
                  : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
              }`}
            >
              <IoCloudUploadOutline className="h-4 w-4" />
              Upload Audio
            </button>
            <button
              type="button"
              onClick={() => setMode("record")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors ${
                mode === "record"
                  ? "bg-black text-white"
                  : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
              }`}
            >
              <IoMicOutline className="h-4 w-4" />
              Record Mic
            </button>
          </div>

          {/* Dropzone / Recorder */}
          <div className="w-full max-w-xl">
            {audioFile ? (
              <div className="flex items-center justify-between rounded-2xl border border-gray-200 bg-white px-5 py-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  <button
                    type="button"
                    onClick={togglePreview}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black text-white hover:bg-gray-800"
                  >
                    {isPlayingPreview ? (
                      <IoPause className="h-4 w-4" />
                    ) : (
                      <IoPlay className="ml-0.5 h-4 w-4" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">
                      {audioFile.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {(audioFile.size / 1024).toFixed(0)} KB · Ready for mono1
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSampleFile(null)}
                  className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-red-600"
                  title="Remove sample"
                >
                  <IoTrashOutline className="h-4 w-4" />
                </button>
              </div>
            ) : mode === "upload" ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) setSampleFile(dropped);
                }}
                onClick={() => {
                  const input = document.createElement("input");
                  input.type = "file";
                  input.accept = "audio/*";
                  input.onchange = (ev) => {
                    const picked = (ev.target as HTMLInputElement).files?.[0];
                    if (picked) setSampleFile(picked);
                  };
                  input.click();
                }}
                className={`flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dotted px-8 py-14 text-center transition-all duration-200 ${
                  isDragging
                    ? "border-black bg-gray-100"
                    : "border-gray-300 bg-gray-50 hover:bg-gray-100/60"
                }`}
              >
                <div className="mb-4 rounded-lg border border-gray-200 bg-white p-3">
                  <IoCloudUploadOutline className="h-5 w-5 text-gray-500" />
                </div>
                <p className="mb-1 text-sm font-medium text-gray-900">
                  Click to upload, or drag and drop
                </p>
                <p className="text-xs text-gray-500">
                  WAV, MP3, M4A, or WebM · 3–10 seconds recommended (max 20MB)
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center rounded-2xl border-2 border-dotted border-gray-300 bg-gray-50 px-8 py-14 text-center">
                {isRecording ? (
                  <>
                    <div className="mb-4 flex items-center gap-2 text-sm font-medium text-red-600">
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
                      Recording · 0:{recordSeconds.toString().padStart(2, "0")}
                    </div>
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                    >
                      <IoStop className="h-4 w-4" />
                      Stop Recording
                    </button>
                  </>
                ) : (
                  <>
                    <div className="mb-4 rounded-lg border border-gray-200 bg-white p-3">
                      <IoMicOutline className="h-5 w-5 text-gray-500" />
                    </div>
                    <button
                      type="button"
                      onClick={startRecording}
                      className="inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
                    >
                      Start Recording
                    </button>
                    <p className="mt-2.5 text-xs text-gray-500">
                      Speak clearly for 4–8 seconds in a quiet room
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Action Bar — matches Text to Speech GenerateButton bar */}
        <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
          <span className="text-xs text-gray-500">mono1 · Voice Clone</span>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={handleSubmit}
            className={`h-9 whitespace-nowrap rounded-lg bg-black px-4 text-sm font-medium text-white transition-colors ${
              canSubmit ? "hover:bg-gray-800" : "cursor-not-allowed opacity-50"
            }`}
          >
            {submitting ? (
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                <span>Cloning Voice...</span>
              </div>
            ) : (
              "Create Voice"
            )}
          </button>
        </div>
      </div>

      {/* Right Settings Sidebar — matches SpeechSidebar */}
      <div className="flex w-full flex-col border-t border-gray-200 bg-white p-5 md:h-full md:w-[350px] md:border-l md:border-t-0 lg:w-[440px]">
        <div className="relative mb-6 flex">
          <div className="absolute bottom-0 left-0 right-0 border-b border-gray-200" />
          <span className="relative z-10 border-b-2 border-black pb-2 text-sm text-black">
            Voice Details
          </span>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto pr-1">
          <div>
            <label
              htmlFor="voice-name"
              className="mb-2 block text-sm font-medium text-gray-800"
            >
              Voice Name <span className="text-red-500">*</span>
            </label>
            <input
              id="voice-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aryx Studio"
              maxLength={80}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-800">
              Language <span className="text-red-500">*</span>
            </label>
            <LanguageSelector value={language} onChange={setLanguage} />
          </div>

          <div>
            <label
              htmlFor="voice-reftext"
              className="mb-2 block text-sm font-medium text-gray-800"
            >
              What did the recording say?{" "}
              <span className="text-red-500">*</span>
            </label>
            <textarea
              id="voice-reftext"
              value={refText}
              onChange={(e) => setRefText(e.target.value)}
              rows={4}
              maxLength={500}
              placeholder="Type the exact words spoken in your audio sample..."
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-gray-400">
              Required so mono1 aligns your voice accurately without drifting.
            </p>
          </div>

          <div>
            <label
              htmlFor="voice-desc"
              className="mb-2 block text-sm font-medium text-gray-800"
            >
              Description{" "}
              <span className="text-xs font-normal text-gray-400">
                (optional)
              </span>
            </label>
            <input
              id="voice-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Warm conversational narrator"
              maxLength={240}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
