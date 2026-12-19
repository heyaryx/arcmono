"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  IoBookOutline,
  IoFilmOutline,
  IoGameControllerOutline,
  IoHappyOutline,
  IoLanguageOutline,
  IoLeafOutline,
  IoMegaphoneOutline,
  IoMicOutline,
} from "react-icons/io5";

import { GenerateButton } from "../generate-button";
import { useAudioStore } from "@/stores/audio-store";
import { useVoiceStore } from "@/stores/voice-store";
import type { ServiceType } from "@/types/services";

const DEFAULT_PLACEHOLDER =
  "Start typing here or paste any text you want to turn into lifelike speech...";

const TEMPLATE_TEXTS = {
  "Narrate a story":
    "Once upon a time in a forest shrouded in mist, a young adventurer discovered an ancient doorway hidden beneath twisted roots. As they reached out to touch the weathered stone, the forest fell silent. What secrets would be revealed beyond this mysterious threshold?",
  "Tell a silly joke":
    "Why don't scientists trust atoms? Because they make up everything! Speaking of making things up, I once convinced my friend that the moon was just the back of the sun. He believed me until nighttime when both were visible in the sky.",
  "Record an advertisement":
    "Introducing TranquilSleep, the revolutionary mattress designed with cutting-edge comfort technology. Experience the perfect balance of support and softness that adapts to your body. Wake up refreshed and energized every morning!",
  "Speak in different languages":
    "Hello! Hola! Bonjour! Ciao! Konnichiwa! Guten Tag! I can help you communicate your message in multiple languages. Perfect for reaching a global audience or adding an international flair to your content.",
  "Direct a dramatic movie scene":
    "The rain beats against the windows as Sarah stares at the faded photograph. 'I never thought it would end this way,' she whispers, her voice barely audible above the storm. Behind her, the door slowly opens. 'It doesn't have to,' says a familiar voice she never expected to hear again.",
  "Hear from a video game character":
    "Greetings, adventurer! I am Captain Varrick of the Starship Horizon. Our mission to explore the outer reaches of the Andromeda galaxy has led us to this mysterious planet. The energy readings are off the charts, and we need your help to investigate the ancient ruins ahead.",
  "Introduce your podcast":
    "Welcome to 'Unexplained Phenomena,' the podcast where we explore the mysteries that science has yet to solve. I'm your host, Alex Morgan, and today we're diving into the fascinating world of synchronicity.",
  "Guide a meditation class":
    "Settle into a comfortable position and gently close your eyes. Take a deep breath in through your nose, filling your lungs completely. Hold for a moment, and then exhale slowly through your mouth, releasing any tension you've been carrying.",
} as const;

interface GeneratedClipResult {
  id: string;
  title: string;
  voiceId: string;
  voiceName: string;
  audioUrl: string;
  duration?: string;
  durationSec?: number;
  elapsedSec?: number;
  rtf?: number;
  createdAt: string;
}

export function TextToSpeechEditor({ service }: { service: ServiceType }) {
  const router = useRouter();
  const [textContent, setTextContent] = useState("");
  const [activePlaceholder, setActivePlaceholder] =
    useState(DEFAULT_PLACEHOLDER);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressStage, setProgressStage] = useState("");
  const [lastStats, setLastStats] = useState<string | null>(null);

  const getSelectedVoice = useVoiceStore((state) => state.getSelectedVoice);
  const selectedLanguage = useVoiceStore((state) => state.selectedLanguage);
  const numStep = useVoiceStore((state) => state.numStep);
  const speed = useVoiceStore((state) => state.speed);
  const guidanceScale = useVoiceStore((state) => state.guidanceScale);
  const normalizeText = useVoiceStore((state) => state.normalizeText);

  const playAudio = useAudioStore((state) => state.playAudio);
  const currentAudio = useAudioStore((state) => state.currentAudio);
  const downloadAudio = useAudioStore((state) => state.downloadAudio);

  const handleGenerateSpeech = async () => {
    const selectedVoice = getSelectedVoice(service);

    if (textContent.trim().length === 0 || !selectedVoice) {
      toast.error("Please enter text and select a voice.");
      return;
    }

    try {
      setLoading(true);
      setProgress(2);
      setProgressStage("Connecting to mono1...");

      const response = await fetch("/api/generate/tts?stream=1", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/x-ndjson",
        },
        body: JSON.stringify({
          text: textContent.trim(),
          voiceId: selectedVoice.id,
          language: selectedLanguage || "en",
          numStep,
          speed,
          guidanceScale,
          normalizeText,
        }),
      });

      if (!response.ok || !response.body) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.error || "Failed to generate speech");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let generatedClip: GeneratedClipResult | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as {
            type: "progress" | "complete" | "error";
            progress?: number;
            stage?: string;
            data?: GeneratedClipResult;
            error?: string;
          };

          if (event.type === "progress") {
            if (typeof event.progress === "number") {
              setProgress(event.progress);
            }
            if (event.stage) {
              setProgressStage(event.stage);
            }
          } else if (event.type === "error") {
            throw new Error(event.error || "Failed to generate speech");
          } else if (event.type === "complete" && event.data) {
            generatedClip = event.data;
            setProgress(100);
          }
        }
      }

      if (!generatedClip) {
        throw new Error("No audio returned from mono1.");
      }

      playAudio({
        id: generatedClip.id,
        title: generatedClip.title,
        voiceId: generatedClip.voiceId,
        voiceName: generatedClip.voiceName,
        audioUrl: generatedClip.audioUrl,
        duration: generatedClip.duration,
        service,
        createdAt: generatedClip.createdAt,
      });

      if (generatedClip.durationSec && generatedClip.elapsedSec) {
        setLastStats(
          `${generatedClip.durationSec.toFixed(1)}s audio · ${generatedClip.elapsedSec.toFixed(1)}s compute · ${numStep} steps`,
        );
      }

      toast.success("Speech generated with mono1!");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to generate speech",
      );
    } finally {
      setLoading(false);
      setProgress(0);
      setProgressStage("");
    }
  };

  return (
    <>
      <textarea
        value={textContent}
        onChange={(e) => setTextContent(e.target.value)}
        placeholder={activePlaceholder}
        disabled={loading}
        className="w-full flex-grow resize-none rounded-lg bg-white p-4 placeholder:font-light placeholder:text-gray-500 focus:border-none focus:outline-none focus:ring-0"
      />

      <div className="mt-4 px-0 md:px-4">
        {textContent.length === 0 ? (
          <div className="mt-auto">
            <p className="mb-2 text-sm text-gray-500">Get started with</p>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { text: "Narrate a story", icon: <IoBookOutline /> },
                  { text: "Tell a silly joke", icon: <IoHappyOutline /> },
                  {
                    text: "Record an advertisement",
                    icon: <IoMegaphoneOutline />,
                  },
                  {
                    text: "Speak in different languages",
                    icon: <IoLanguageOutline />,
                  },
                  {
                    text: "Direct a dramatic movie scene",
                    icon: <IoFilmOutline />,
                  },
                  {
                    text: "Hear from a video game character",
                    icon: <IoGameControllerOutline />,
                  },
                  {
                    text: "Introduce your podcast",
                    icon: <IoMicOutline />,
                  },
                  {
                    text: "Guide a meditation class",
                    icon: <IoLeafOutline />,
                  },
                ] as const
              ).map(({ text, icon }) => (
                <button
                  key={text}
                  className="flex items-center rounded-lg border border-gray-200 bg-white p-2 text-xs hover:bg-gray-50"
                  onMouseEnter={() =>
                    setActivePlaceholder(TEMPLATE_TEXTS[text])
                  }
                  onMouseLeave={() =>
                    setActivePlaceholder(DEFAULT_PLACEHOLDER)
                  }
                  onClick={() => setTextContent(TEMPLATE_TEXTS[text])}
                >
                  <span className="mr-2 text-gray-500">{icon}</span>
                  {text}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <GenerateButton
            onGenerate={handleGenerateSpeech}
            onDownload={downloadAudio}
            canDownload={Boolean(currentAudio)}
            isDisabled={
              textContent.length > 5000 ||
              textContent.trim().length === 0 ||
              loading
            }
            isLoading={loading}
            progress={progress}
            progressStage={progressStage}
            showDownload={true}
            statusLabel={lastStats ? `mono1 · ${lastStats}` : "mono1"}
            showStatus={true}
            characterCount={textContent.length}
            characterLimit={5000}
            showCharacterCount={true}
          />
        )}
      </div>
    </>
  );
}
