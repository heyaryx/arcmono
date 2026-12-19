"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import {
  IoChatboxOutline,
  IoChevronBack,
  IoChevronForward,
  IoEllipsisVertical,
  IoInformationCircleOutline,
  IoLibraryOutline,
  IoLogOutOutline,
  IoMicOutline,
  IoQrCodeOutline,
} from "react-icons/io5";

import { AboutConnectModal } from "./about-connect-modal";
import { ArcmonoLogo } from "./arcmono-logo";
import { useAuthMode } from "./auth-context";

export default function Sidebar({ isMobile = false }: { isMobile?: boolean }) {
  const pathname = usePathname();
  const { authEnabled } = useAuthMode();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const isExpanded = isMobile || !isCollapsed;

  return (
    <>
      <div
        className={`${isExpanded ? "w-64" : "w-[68px]"} flex h-full flex-col border-r border-gray-200 bg-white px-3 py-4 transition-all duration-200 ease-in-out`}
      >
        {/* Header */}
        <div
          className={`flex items-center ${isExpanded ? "justify-between px-1" : "flex-col gap-2"}`}
        >
          {isExpanded ? (
            <Link
              href="/app/speech-synthesis/text-to-speech"
              className="flex items-center gap-2"
            >
              <ArcmonoLogo className="h-7 w-7 shrink-0" />
              <h1 className="text-lg font-bold tracking-tight text-gray-900">
                Arcmono
              </h1>
            </Link>
          ) : (
            <Link
              href="/app/speech-synthesis/text-to-speech"
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-gray-100"
              title="Arcmono"
            >
              <ArcmonoLogo className="h-6 w-6" />
            </Link>
          )}

          {!isMobile && (
            <button
              type="button"
              onClick={() => setIsCollapsed((prev) => !prev)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-gray-500 transition-colors hover:border-gray-200 hover:bg-gray-100 hover:text-gray-900"
              title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {isCollapsed ? (
                <IoChevronForward className="h-4 w-4" />
              ) : (
                <IoChevronBack className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="mt-6 flex flex-1 flex-col gap-1">
          <SectionHeader isExpanded={isExpanded}>Playground</SectionHeader>
          <SidebarButton
            icon={<IoChatboxOutline className="h-4 w-4" />}
            isExpanded={isExpanded}
            isActive={pathname.includes("/app/speech-synthesis/text-to-speech")}
            href="/app/speech-synthesis/text-to-speech"
            label="Text to Speech"
          >
            Text to Speech
          </SidebarButton>
          <SidebarButton
            icon={<IoMicOutline className="h-4 w-4" />}
            isExpanded={isExpanded}
            isActive={pathname.includes("/app/voice-clone")}
            href="/app/voice-clone"
            label="Voice Clone"
          >
            Voice Clone
          </SidebarButton>
          <SidebarButton
            icon={<IoLibraryOutline className="h-4 w-4" />}
            isExpanded={isExpanded}
            isActive={pathname.includes("/app/voices")}
            href="/app/voices"
            label="Voice Library"
          >
            Voice Library
          </SidebarButton>
        </nav>

        {/* About & Mobile QR Connect */}
        <div className="mb-2">
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            title={!isExpanded ? "About & Mobile QR" : undefined}
            className={`flex w-full items-center rounded-lg py-2 text-sm text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900 ${
              isExpanded ? "px-2.5" : "justify-center px-2"
            }`}
          >
            <div className="flex h-5 w-5 shrink-0 items-center justify-center">
              <IoQrCodeOutline className="h-4 w-4" />
            </div>
            {isExpanded && (
              <span className="ml-3 truncate whitespace-nowrap">
                Mobile QR &amp; About
              </span>
            )}
          </button>
        </div>

        {/* Bottom Profile Container */}
        {authEnabled ? (
          <ClerkProfileBox
            isExpanded={isExpanded}
            onOpenAbout={() => setAboutOpen(true)}
          />
        ) : (
          <LocalProfileBox
            isExpanded={isExpanded}
            onOpenAbout={() => setAboutOpen(true)}
          />
        )}
      </div>

      <AboutConnectModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        authEnabled={authEnabled}
      />
    </>
  );
}

function LocalProfileBox({
  isExpanded,
  onOpenAbout,
}: {
  isExpanded: boolean;
  onOpenAbout: () => void;
}) {
  return (
    <div className="mt-auto border-t border-gray-100 pt-3">
      <button
        type="button"
        onClick={onOpenAbout}
        className={`flex w-full items-center rounded-xl border border-gray-200 bg-white transition-colors hover:bg-gray-50 ${
          isExpanded ? "justify-between px-2.5 py-2" : "justify-center p-1.5"
        }`}
        title={!isExpanded ? "Standalone Studio" : undefined}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black text-[11px] font-semibold text-white">
            AM
          </div>
          {isExpanded && (
            <div className="min-w-0 text-left">
              <p className="truncate text-xs font-medium text-gray-900">
                Local Studio
              </p>
              <p className="truncate text-[11px] text-gray-400">
                Offline · No Login
              </p>
            </div>
          )}
        </div>
        {isExpanded && (
          <IoInformationCircleOutline className="h-4 w-4 shrink-0 text-gray-400" />
        )}
      </button>
    </div>
  );
}

function ClerkProfileBox({
  isExpanded,
  onOpenAbout,
}: {
  isExpanded: boolean;
  onOpenAbout: () => void;
}) {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    }
    if (profileOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [profileOpen]);

  const displayName =
    user?.fullName ||
    user?.firstName ||
    user?.username ||
    user?.primaryEmailAddress?.emailAddress?.split("@")[0] ||
    "Account";
  const email = user?.primaryEmailAddress?.emailAddress || "";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <div
      className="relative mt-auto border-t border-gray-100 pt-3"
      ref={profileRef}
    >
      {isLoaded && user ? (
        <>
          <button
            type="button"
            onClick={() => setProfileOpen((o) => !o)}
            className={`flex w-full items-center rounded-xl border border-gray-200 bg-white transition-colors hover:bg-gray-50 ${
              isExpanded
                ? "justify-between px-2.5 py-2"
                : "justify-center p-1.5"
            }`}
            title={!isExpanded ? displayName : undefined}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {user.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.imageUrl}
                  alt={displayName}
                  className="h-7 w-7 shrink-0 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black text-[11px] font-semibold text-white">
                  {initials}
                </div>
              )}
              {isExpanded && (
                <div className="min-w-0 text-left">
                  <p className="truncate text-xs font-medium text-gray-900">
                    {displayName}
                  </p>
                  {email && (
                    <p className="truncate text-[11px] text-gray-400">
                      {email}
                    </p>
                  )}
                </div>
              )}
            </div>
            {isExpanded && (
              <IoEllipsisVertical className="h-4 w-4 shrink-0 text-gray-400" />
            )}
          </button>

          {profileOpen && (
            <div className="absolute bottom-14 left-0 z-30 w-60 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
              <div className="border-b border-gray-100 px-3.5 py-3">
                <p className="truncate text-sm font-medium text-gray-900">
                  {displayName}
                </p>
                {email && (
                  <p className="truncate text-xs text-gray-500">{email}</p>
                )}
              </div>

              <div className="p-1.5">
                <Link
                  href="/app/voice-clone"
                  onClick={() => setProfileOpen(false)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100"
                >
                  <IoMicOutline className="h-4 w-4 text-gray-500" />
                  Clone a Voice
                </Link>
                <Link
                  href="/app/voices"
                  onClick={() => setProfileOpen(false)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100"
                >
                  <IoLibraryOutline className="h-4 w-4 text-gray-500" />
                  Manage Voice Library
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onOpenAbout();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100"
                >
                  <IoQrCodeOutline className="h-4 w-4 text-gray-500" />
                  Mobile QR &amp; About
                </button>
              </div>

              <div className="border-t border-gray-100 p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    void signOut({ redirectUrl: "/sign-in" });
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <IoLogOutOutline className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <Link
          href="/sign-in"
          className="flex w-full items-center justify-center rounded-lg bg-black px-3 py-2 text-xs font-medium text-white hover:bg-gray-800"
        >
          {isExpanded ? "Sign in" : "In"}
        </Link>
      )}
    </div>
  );
}

function SectionHeader({
  children,
  isExpanded,
}: {
  children: ReactNode;
  isExpanded: boolean;
}) {
  if (!isExpanded) {
    return <div className="my-2 border-t border-gray-100" />;
  }

  return (
    <div className="mb-1 mt-2 px-2.5">
      <span className="text-xs font-medium uppercase tracking-wider text-gray-400">
        {children}
      </span>
    </div>
  );
}

function SidebarButton({
  icon,
  children,
  isExpanded,
  isActive,
  href,
  label,
}: {
  icon: ReactNode;
  children: ReactNode;
  isExpanded: boolean;
  isActive: boolean;
  href: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      title={!isExpanded ? label : undefined}
      className={`flex items-center rounded-lg py-2 text-sm transition-colors ${isExpanded ? "px-2.5" : "justify-center px-2"} ${isActive ? "bg-gray-100 font-medium text-black" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"}`}
    >
      <div className="flex h-5 w-5 shrink-0 items-center justify-center">
        {icon}
      </div>
      {isExpanded && (
        <span className="ml-3 truncate whitespace-nowrap">{children}</span>
      )}
    </Link>
  );
}
