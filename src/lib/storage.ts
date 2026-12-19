import fs from "node:fs/promises";
import path from "node:path";

import { env } from "./env";

const STORAGE_ROOT = path.resolve(
  process.cwd(),
  env.AUDIO_STORAGE_DIR || "./data/audio",
);

function resolveSafePath(relativeKey: string): string {
  const normalized = path.normalize(relativeKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.resolve(STORAGE_ROOT, normalized);

  if (!fullPath.startsWith(STORAGE_ROOT + path.sep) && fullPath !== STORAGE_ROOT) {
    throw new Error("Invalid storage path");
  }

  return fullPath;
}

export function getAudioAbsolutePath(key: string): string {
  return resolveSafePath(key);
}

export function getContentTypeFromPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".wav":
      return "audio/wav";
    case ".mp3":
      return "audio/mpeg";
    case ".ogg":
      return "audio/ogg";
    case ".webm":
      return "audio/webm";
    case ".m4a":
    case ".mp4":
      return "audio/mp4";
    case ".flac":
      return "audio/flac";
    default:
      return "audio/wav";
  }
}

export function getExtensionFromContentType(contentType: string): string {
  const normalized = contentType.split(";")[0]?.trim().toLowerCase();
  switch (normalized) {
    case "audio/mpeg":
    case "audio/mp3":
      return ".mp3";
    case "audio/ogg":
      return ".ogg";
    case "audio/webm":
      return ".webm";
    case "audio/mp4":
    case "audio/x-m4a":
    case "audio/m4a":
      return ".m4a";
    case "audio/flac":
      return ".flac";
    case "audio/wav":
    case "audio/wave":
    case "audio/x-wav":
    default:
      return ".wav";
  }
}

interface SaveAudioOptions {
  buffer: Buffer;
  key: string;
}

export async function saveAudio({ buffer, key }: SaveAudioOptions): Promise<string> {
  const fullPath = resolveSafePath(key);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
  return key;
}

export async function readAudio(key: string): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  const fullPath = resolveSafePath(key);
  const buffer = await fs.readFile(fullPath);
  return {
    buffer,
    contentType: getContentTypeFromPath(fullPath),
  };
}

export async function deleteAudio(key: string): Promise<void> {
  const fullPath = resolveSafePath(key);
  await fs.unlink(fullPath).catch((err: NodeJS.ErrnoException) => {
    if (err.code !== "ENOENT") {
      throw err;
    }
  });
}
