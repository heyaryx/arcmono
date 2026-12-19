import { getServerAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deleteAudio, readAudio } from "@/lib/storage";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ voiceId: string }> },
) {
  const { userId } = await getServerAuth();
  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { voiceId } = await params;

  const voice = await prisma.voice.findUnique({
    where: { id: voiceId },
    select: {
      variant: true,
      userId: true,
      audioPath: true,
    },
  });

  if (!voice) {
    return new Response("Not found", { status: 404 });
  }

  if (voice.variant === "CUSTOM" && voice.userId !== userId) {
    return new Response("Not found", { status: 404 });
  }

  if (!voice.audioPath) {
    return new Response("Voice audio is not available yet", { status: 409 });
  }

  try {
    const { buffer, contentType } = await readAudio(voice.audioPath);
    const total = buffer.byteLength;
    const cacheControl =
      voice.variant === "SYSTEM"
        ? "public, max-age=86400"
        : "private, max-age=3600";

    const range = request.headers.get("range");
    if (range) {
      const match = /bytes=(\d*)-(\d*)/.exec(range);
      if (match) {
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2]
          ? Math.min(parseInt(match[2], 10), total - 1)
          : total - 1;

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
  } catch {
    return new Response("Voice audio file not found on disk", { status: 404 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ voiceId: string }> },
) {
  const { userId } = await getServerAuth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { voiceId } = await params;

  const voice = await prisma.voice.findUnique({
    where: { id: voiceId },
    select: { id: true, variant: true, userId: true, audioPath: true },
  });

  if (!voice || voice.variant !== "CUSTOM" || voice.userId !== userId) {
    return Response.json(
      { error: "Custom voice not found" },
      { status: 404 },
    );
  }

  await prisma.voice.delete({ where: { id: voice.id } });
  if (voice.audioPath) {
    await deleteAudio(voice.audioPath).catch(() => {});
  }

  return Response.json({ deleted: true });
}
