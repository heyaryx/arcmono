import { auth } from "@clerk/nextjs/server";
import { getVoicesList } from "@/lib/history";

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const voices = await getVoicesList(userId);
  return Response.json({ voices });
}
