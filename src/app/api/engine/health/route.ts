import { auth } from "@clerk/nextjs/server";
import { getMono1Health } from "@/lib/mono-engine";

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const health = await getMono1Health();
  return Response.json(health);
}
