import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { getServerAuth } from "@/lib/auth";
import { parseBuffer } from "music-metadata";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { saveAudio } from "@/lib/storage";

const execFileAsync = promisify(execFile);

const GRADIENT_PALETTE = [
  "linear-gradient(45deg, #8b5cf6, #ec4899, #ffffff, #3b82f6)",
  "linear-gradient(45deg, #3b82f6, #10b981, #ffffff, #f59e0b)",
  "linear-gradient(45deg, #ec4899, #f97316, #ffffff, #8b5cf6)",
  "linear-gradient(45deg, #10b981, #3b82f6, #ffffff, #f43f5e)",
  "linear-gradient(45deg, #f43f5e, #f59e0b, #ffffff, #10b981)",
];

const createVoiceSchema = z.object({
  name: z.string().trim().min(1, "Voice name is required").max(80),
  refText: z
    .string()
    .trim()
    .min(3, "Transcript of what the recording says is required")
    .max(500),
  language: z.string().trim().min(2, "Language is required").max(16),
  category: z.string().trim().default("CUSTOM"),
  description: z.string().trim().max(240).optional(),
});

const MAX_UPLOAD_SIZE_BYTES = 20 * 1024 * 1024;
const MIN_AUDIO_DURATION_SECONDS = 2;

async function convertToMonoWav24k(inputBuffer: Buffer): Promise<{
  wavBuffer: Buffer;
  duration: number;
}> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "arcmono-voice-"));
  const inPath = path.join(tmpDir, "input");
  const outPath = path.join(tmpDir, "output.wav");

  try {
    await fs.writeFile(inPath, inputBuffer);
    await execFileAsync("ffmpeg", [
      "-y",
      "-i",
      inPath,
      "-ac",
      "1",
      "-ar",
      "24000",
      "-c:a",
      "pcm_s16le",
      "-t",
      "12",
      outPath,
    ]);

    const wavBuffer = await fs.readFile(outPath);
    const meta = await parseBuffer(
      new Uint8Array(wavBuffer),
      { mimeType: "audio/wav" },
      { duration: true },
    );
    const duration = meta.format.duration ?? 0;
    return { wavBuffer, duration };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function POST(request: Request) {
  const { userId } = await getServerAuth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let name = "";
  let refText = "";
  let language = "en";
  let category = "CUSTOM";
  let description: string | undefined;
  let rawBuffer: Buffer;

  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    name = String(formData.get("name") ?? "");
    refText = String(formData.get("refText") ?? "");
    language = String(formData.get("language") ?? "en");
    category = String(formData.get("category") ?? "CUSTOM");
    const descVal = formData.get("description");
    description = descVal ? String(descVal) : undefined;

    const file = formData.get("audio");
    if (!(file instanceof File) || file.size === 0) {
      return Response.json(
        { error: "Please upload or record an audio sample" },
        { status: 400 },
      );
    }
    rawBuffer = Buffer.from(await file.arrayBuffer());
  } else {
    const url = new URL(request.url);
    name = url.searchParams.get("name") ?? "";
    refText = url.searchParams.get("refText") ?? "";
    language = url.searchParams.get("language") ?? "en";
    category = url.searchParams.get("category") ?? "CUSTOM";
    description = url.searchParams.get("description") ?? undefined;
    rawBuffer = Buffer.from(await request.arrayBuffer());
  }

  const validation = createVoiceSchema.safeParse({
    name,
    refText,
    language,
    category,
    description,
  });

  if (!validation.success) {
    return Response.json(
      {
        error: validation.error.issues[0]?.message ?? "Invalid input",
        issues: validation.error.issues,
      },
      { status: 400 },
    );
  }

  if (!rawBuffer.byteLength) {
    return Response.json(
      { error: "Please upload or record an audio sample" },
      { status: 400 },
    );
  }

  if (rawBuffer.byteLength > MAX_UPLOAD_SIZE_BYTES) {
    return Response.json(
      { error: "Audio file exceeds the 20 MB size limit" },
      { status: 413 },
    );
  }

  let wavBuffer: Buffer;
  let duration: number;
  try {
    const converted = await convertToMonoWav24k(rawBuffer);
    wavBuffer = converted.wavBuffer;
    duration = converted.duration;
  } catch {
    return Response.json(
      { error: "Could not decode audio file. Please use WAV, MP3, M4A, or WebM." },
      { status: 422 },
    );
  }

  if (duration < MIN_AUDIO_DURATION_SECONDS) {
    return Response.json(
      {
        error: `Audio too short (${duration.toFixed(1)}s). Record or upload at least ${MIN_AUDIO_DURATION_SECONDS} seconds of clear speech.`,
      },
      { status: 422 },
    );
  }

  let createdVoiceId: string | null = null;
  const gradientColors =
    GRADIENT_PALETTE[Math.floor(Math.random() * GRADIENT_PALETTE.length)]!;

  try {
    const voice = await prisma.voice.create({
      data: {
        userId,
        name: validation.data.name,
        variant: "CUSTOM",
        category: validation.data.category || "CUSTOM",
        language: validation.data.language,
        description: validation.data.description || null,
        refText: validation.data.refText,
        gradientColors,
      },
    });

    createdVoiceId = voice.id;
    const audioPath = `voices/custom/${userId}/${voice.id}.wav`;

    await saveAudio({
      buffer: wavBuffer,
      key: audioPath,
    });

    await prisma.voice.update({
      where: { id: voice.id },
      data: { audioPath },
    });

    return Response.json(
      {
        voice: {
          id: voice.id,
          name: voice.name,
          description: voice.description,
          category: voice.category,
          language: voice.language,
          variant: voice.variant,
          gradientColors: voice.gradientColors,
          audioUrl: `/api/voices/${voice.id}`,
        },
        message: "Voice created successfully",
      },
      { status: 201 },
    );
  } catch {
    if (createdVoiceId) {
      await prisma.voice
        .delete({ where: { id: createdVoiceId } })
        .catch(() => {});
    }
    return Response.json(
      { error: "Failed to create voice. Please retry." },
      { status: 500 },
    );
  }
}
