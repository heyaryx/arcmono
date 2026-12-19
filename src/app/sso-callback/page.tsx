import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SSOCallbackPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-900 border-t-transparent" />
        <span>Completing sign in...</span>
      </div>
      <Suspense>
        <AuthenticateWithRedirectCallback />
      </Suspense>
    </div>
  );
}
