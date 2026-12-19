import { getServerAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deleteAudio, readAudio } from "@/lib/storage";

function buildRangeResponse(
  request: Request,
  buffer: Buffer,
  contentType: string,
  cacheControl: string,
): Response {
  const total = buffer.byteLength;
  const range = request.headers.get("range");

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;

      if (start >= 0 && start <= end && end < total) {
        const chunk = buffer.subarray(start, end + 1);
        return new Response(new Uint8Array(chunk), {
          status: 206,
          headers: {
            "Content-Type": contentType,
            "Content-Range": `bytes ${start}-${end}/${total}`,
            "Accept-Ranges": "bytes",
            "Content-Length": String(chunk.byteLength),
            "Cache-Control": cacheControl,
          },
        });
      }
    }
  }

  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(total),
      "Accept-Ranges": "bytes",
      "Cache-Control": cacheControl,
    },
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ generationId: string }> },
) {
  const { userId } = await getServerAuth();
  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { generationId } = await params;

  const clip = await prisma.audioClip.findUnique({
    where: { id: generationId, userId },
  });

  if (!clip) {
    return new Response("Not found", { status: 404 });
  }

  if (!clip.audioPath) {
    return new Response("Audio is not available yet", { status: 409 });
  }

  try {
    const { buffer, contentType } = await readAudio(clip.audioPath);
    return buildRangeResponse(
      request,
      buffer,
      contentType,
      "private, max-age=3600",
    );
  } catch {
    return new Response("Audio file not found on disk", { status: 404 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ generationId: string }> },
) {
  const { userId } = await getServerAuth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { generationId } = await params;

  const clip = await prisma.audioClip.findUnique({
    where: { id: generationId, userId },
    select: { id: true, audioPath: true },
  });

  if (!clip) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.audioClip.delete({ where: { id: clip.id } });
  if (clip.audioPath) {
    await deleteAudio(clip.audioPath).catch(() => {});
  }

  return Response.json({ deleted: true });
}
