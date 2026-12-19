import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { env } from "./env";

export const MONO_V1_MODEL_ID = "mono1";

export interface MonoGenerateRequest {
  text: string;
  voiceAudioPath: string;
  refText?: string | null;
  language?: string;
  numStep?: number;
  speed?: number;
  guidanceScale?: number;
  normalizeText?: boolean;
}

export interface MonoGenerateResult {
  buffer: Buffer;
  duration: number;
  elapsed: number;
  rtf: number;
}

const globalForEngine = global as unknown as {
  mono1Spawning?: boolean;
};

function ensureMono1WorkerStarted() {
  if (globalForEngine.mono1Spawning) return;

  const pythonPath = path.resolve(process.cwd(), "engine/.venv/bin/python");
  const scriptPath = path.resolve(process.cwd(), "engine/mono1_server.py");

  if (!fs.existsSync(pythonPath) || !fs.existsSync(scriptPath)) {
    return;
  }

  globalForEngine.mono1Spawning = true;
  const child = spawn(pythonPath, [scriptPath], {
    cwd: process.cwd(),
    detached: true,
    stdio: "ignore",
  });
  child.unref();

  setTimeout(() => {
    globalForEngine.mono1Spawning = false;
  }, 15_000);
}

export async function getMono1Health(): Promise<{
  ready: boolean;
  model: string;
  device?: string;
  cachedVoices?: number;
}> {
  try {
    const res = await fetch(`${env.MONO_V1_API_URL}/health`, {
      cache: "no-store",
    });
    if (!res.ok) {
      return { ready: false, model: MONO_V1_MODEL_ID };
    }
    const data = (await res.json()) as {
      status?: string;
      device?: string;
      loaded?: boolean;
      cached_voices?: number;
    };
    return {
      ready: data.status === "ok" && Boolean(data.loaded),
      model: MONO_V1_MODEL_ID,
      device: data.device,
      cachedVoices: data.cached_voices ?? 0,
    };
  } catch {
    ensureMono1WorkerStarted();
    return { ready: false, model: MONO_V1_MODEL_ID };
  }
}

export async function generateWithMonoV1Stream(
  input: MonoGenerateRequest,
  onProgress?: (progress: number, stage: string) => void,
): Promise<MonoGenerateResult> {
  let response: Response;

  try {
    response = await fetch(`${env.MONO_V1_API_URL}/generate-stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MONO_V1_MODEL_ID,
        text: input.text,
        voice_audio_path: input.voiceAudioPath,
        ref_text: input.refText ?? undefined,
        language: input.language ?? "en",
        num_step: input.numStep ?? 16,
        speed: input.speed ?? 1.0,
        guidance_scale: input.guidanceScale ?? 2.0,
        normalize_text: input.normalizeText ?? false,
      }),
    });
  } catch {
    ensureMono1WorkerStarted();
    throw new Error(
      `${MONO_V1_MODEL_ID} is warming up. Please try again in a few seconds.`,
    );
  }

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      detail || `${MONO_V1_MODEL_ID} failed to synthesize speech.`,
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let finalResult: MonoGenerateResult | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buf += decoder.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.trim()) continue;
      const evt = JSON.parse(line) as {
        type: "progress" | "complete" | "error";
        progress?: number;
        stage?: string;
        audio_b64?: string;
        duration?: number;
        elapsed?: number;
        rtf?: number;
        error?: string;
      };

      if (evt.type === "progress" && onProgress) {
        onProgress(evt.progress ?? 0, evt.stage ?? "Synthesizing...");
      } else if (evt.type === "error") {
        throw new Error(evt.error || `${MONO_V1_MODEL_ID} synthesis failed.`);
      } else if (evt.type === "complete" && evt.audio_b64) {
        finalResult = {
          buffer: Buffer.from(evt.audio_b64, "base64"),
          duration: evt.duration ?? 0,
          elapsed: evt.elapsed ?? 0,
          rtf: evt.rtf ?? 0,
        };
      }
    }
  }

  if (!finalResult) {
    throw new Error(`${MONO_V1_MODEL_ID} returned no audio.`);
  }

  return finalResult;
}
