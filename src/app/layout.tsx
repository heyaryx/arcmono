import "./globals.css";

import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "react-hot-toast";

import { AuthModeProvider } from "@/components/client/auth-context";
import { isAuthEnabled } from "@/lib/auth";

export const metadata: Metadata = {
  title: {
    default: "Arcmono",
    template: "%s | Arcmono",
  },
  description: "AI voice studio powered by mono1",
  icons: [{ rel: "icon", url: "/logo.svg", type: "image/svg+xml" }],
};

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const authEnabled = isAuthEnabled();

  const inner = (
    <AuthModeProvider authEnabled={authEnabled}>
      <Toaster position="top-center" />
      {children}
    </AuthModeProvider>
  );

  return (
    <html lang="en" className={inter.className}>
      <body>{authEnabled ? <ClerkProvider>{inner}</ClerkProvider> : inner}</body>
    </html>
  );
}
