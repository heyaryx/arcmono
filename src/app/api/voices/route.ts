import { getServerAuth } from "@/lib/auth";
import { getVoicesList } from "@/lib/history";

export async function GET() {
  const { userId } = await getServerAuth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const voices = await getVoicesList(userId);
  return Response.json({ voices });
}
