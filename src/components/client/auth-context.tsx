"use client";

import { createContext, useContext } from "react";

interface AuthModeContextValue {
  authEnabled: boolean;
}

const AuthModeContext = createContext<AuthModeContextValue>({
  authEnabled: false,
});

export function AuthModeProvider({
  authEnabled,
  children,
}: {
  authEnabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <AuthModeContext.Provider value={{ authEnabled }}>
      {children}
    </AuthModeContext.Provider>
  );
}

export function useAuthMode() {
  return useContext(AuthModeContext);
}
