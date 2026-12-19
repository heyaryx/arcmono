import { getServerAuth } from "@/lib/auth";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  generateWithMonoV1Stream,
  MONO_V1_MODEL_ID,
} from "@/lib/mono-engine";
import { getAudioAbsolutePath, saveAudio } from "@/lib/storage";

const generateTtsSchema = z.object({
  text: z.string().min(1).max(5000),
  voiceId: z.string().min(1),
  language: z.string().default("en"),
  numStep: z.number().int().min(6).max(32).default(16),
  speed: z.number().min(0.5).max(2.0).default(1.0),
  guidanceScale: z.number().min(1.0).max(5.0).default(2.0),
  normalizeText: z.boolean().default(false),
});

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export async function POST(request: Request) {
  const { userId } = await getServerAuth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = generateTtsSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid input", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const {
    text,
    voiceId,
    language,
    numStep,
    speed,
    guidanceScale,
    normalizeText,
  } = parsed.data;

  const voice = await prisma.voice.findUnique({
    where: {
      id: voiceId,
      OR: [{ variant: "SYSTEM" }, { variant: "CUSTOM", userId }],
    },
    select: { id: true, name: true, audioPath: true, refText: true },
  });

  if (!voice || !voice.audioPath) {
    return Response.json({ error: "Voice not found" }, { status: 404 });
  }

  const url = new URL(request.url);
  const wantsStream =
    url.searchParams.get("stream") === "1" ||
    request.headers.get("accept")?.includes("application/x-ndjson");

  const runGeneration = async (
    onProgress?: (progress: number, stage: string) => void,
  ) => {
    const result = await generateWithMonoV1Stream(
      {
        text,
        voiceAudioPath: getAudioAbsolutePath(voice.audioPath!),
        refText: voice.refText,
        language,
        numStep,
        speed,
        guidanceScale,
        normalizeText,
      },
      onProgress,
    );

    onProgress?.(98, "Saving audio...");

    const formattedDuration = formatDuration(result.duration);
    const title = text.slice(0, 60) + (text.length > 60 ? "..." : "");
    const clip = await prisma.audioClip.create({
      data: {
        userId,
        service: "mono_v1",
        title,
        text,
        voiceId: voice.id,
        voiceName: voice.name,
        duration: formattedDuration,
        language,
        status: "ready",
      },
    });

    const audioPath = `generations/${userId}/${clip.id}.wav`;
    await saveAudio({ buffer: result.buffer, key: audioPath });

    await prisma.audioClip.update({
      where: { id: clip.id },
      data: { audioPath },
    });

    onProgress?.(100, `Done in ${result.elapsed.toFixed(1)}s`);

    return {
      id: clip.id,
      model: MONO_V1_MODEL_ID,
      title: clip.title,
      voiceId: voice.id,
      voiceName: voice.name,
      audioUrl: `/api/audio/${clip.id}`,
      duration: formattedDuration,
      durationSec: result.duration,
      elapsedSec: result.elapsed,
      rtf: result.rtf,
      createdAt: clip.createdAt.toLocaleDateString(),
    };
  };

  if (!wantsStream) {
    try {
      const result = await runGeneration();
      return Response.json(result);
    } catch (err) {
      return Response.json(
        {
          error:
            err instanceof Error ? err.message : "Failed to generate speech",
        },
        { status: 503 },
      );
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
        } catch {
          // Stream closed
        }
      };

      try {
        const result = await runGeneration((progress, stage) => {
          send({ type: "progress", progress, stage });
        });
        send({ type: "complete", data: result });
      } catch (err) {
        send({
          type: "error",
          error:
            err instanceof Error ? err.message : "Failed to generate speech",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
