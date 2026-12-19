import { auth } from "@clerk/nextjs/server";

export const LOCAL_USER_ID = "local-user";

export function isAuthEnabled(): boolean {
  if (process.env.ARCMONO_AUTH !== "clerk") return false;
  const pub = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() ?? "";
  const sec = process.env.CLERK_SECRET_KEY?.trim() ?? "";
  if (!pub || !sec) return false;
  if (pub.includes("replace_with") || sec.includes("replace_with")) return false;
  return true;
}

export async function getServerAuth(): Promise<{
  userId: string | null;
  authEnabled: boolean;
}> {
  if (!isAuthEnabled()) {
    return { userId: LOCAL_USER_ID, authEnabled: false };
  }
  const { userId } = await auth();
  return { userId, authEnabled: true };
}

export async function requirePageUserId(): Promise<string> {
  if (!isAuthEnabled()) {
    return LOCAL_USER_ID;
  }
  const { userId } = await auth.protect();
  return userId;
}
