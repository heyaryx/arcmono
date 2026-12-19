"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import {
  IoCheckmark,
  IoClose,
  IoCopyOutline,
  IoLogoGithub,
  IoPhonePortraitOutline,
} from "react-icons/io5";

import { ArcmonoLogo } from "./arcmono-logo";

export function AboutConnectModal({
  open,
  onClose,
  authEnabled,
}: {
  open: boolean;
  onClose: () => void;
  authEnabled: boolean;
}) {
  const [tunnelUrl, setTunnelUrl] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const connectUrl =
    tunnelUrl ||
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:3001");

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch("/api/tunnel", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { url?: string | null } | null) => {
        if (active) setTunnelUrl(data?.url ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !connectUrl) return;
    let active = true;
    QRCode.toDataURL(connectUrl, {
      width: 220,
      margin: 2,
      color: { dark: "#0E0E10", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, connectUrl]);

  if (!open) return null;

  const copyUrl = () => {
    navigator.clipboard.writeText(connectUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ArcmonoLogo className="h-7 w-7" />
            <div>
              <h2 className="text-sm font-semibold text-gray-900">
                About Arcmono
              </h2>
              <p className="text-[11px] text-gray-500">
                v0.1.0 · Powered by mono1
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            aria-label="Close"
          >
            <IoClose className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Features & Mode */}
          <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 text-xs text-gray-600">
            <p className="font-medium text-gray-900">
              AI Voice Studio · 646 Languages
            </p>
            <p className="mt-1 leading-relaxed">
              Text to Speech, instant Voice Cloning from 3–10s samples, and a
              searchable Voice Library running on your own hardware.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <span className="rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-gray-700">
                {authEnabled ? "Clerk Multi-User Auth" : "Standalone · Zero Auth"}
              </span>
              <span className="rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-gray-700">
                Offline-Ready
              </span>
              <span className="rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-gray-700">
                mono1 Engine
              </span>
            </div>
          </div>

          {/* Mobile QR Connect */}
          <div className="rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-900">
              <IoPhonePortraitOutline className="h-4 w-4 text-[#4B3BFF]" />
              <span>Scan with Phone to Connect</span>
              {tunnelUrl && (
                <span className="ml-auto rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                  Cloudflare Tunnel Live
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-col items-center gap-3">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt="Scan QR to open Arcmono on your phone"
                  className="h-44 w-44 rounded-xl border border-gray-100 bg-white p-1.5"
                />
              ) : (
                <div className="flex h-44 w-44 items-center justify-center rounded-xl border border-gray-100 bg-gray-50 text-xs text-gray-400">
                  Generating QR...
                </div>
              )}

              <div className="flex w-full items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5">
                <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-gray-700">
                  {connectUrl}
                </span>
                <button
                  type="button"
                  onClick={copyUrl}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-medium text-gray-700 shadow-2xs hover:bg-gray-100"
                >
                  {copied ? (
                    <>
                      <IoCheckmark className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <IoCopyOutline className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              {!tunnelUrl && (
                <p className="text-center text-[11px] text-gray-400">
                  Run <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-gray-600">npm start -- --tunnel</code> for a public{" "}
                  <code className="font-mono">trycloudflare.com</code> QR URL.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1 text-xs text-gray-500">
            <a
              href="https://github.com/heyaryx/arcmono"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-gray-700 hover:text-black"
            >
              <IoLogoGithub className="h-4 w-4" />
              GitHub Repository
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-black px-3.5 py-1.5 text-xs font-medium text-white hover:bg-gray-800"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
