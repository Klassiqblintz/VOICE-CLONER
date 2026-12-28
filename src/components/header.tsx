"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Moon, Sun } from "lucide-react";
import { useTheme } from "@/store/theme";

// Map pathname to a display title used in the header and breadcrumbs
const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/klassiq-voice": "Klassiq Voice",
  "/clone": "Voice Cloning",
  "/studio": "Voice Studio",
  "/visualizer": "Audio Visualizer",
  "/image-combiner": "Image Combiner",
  "/qr-studio": "QR Studio",
  "/compressor": "Image Compressor",
  "/pdf-tools": "PDF Tools",
  "/transcribe": "Transcription",
  "/bg-remover": "Background Remover",
  "/image-to-text": "Image to Text",
  "/media-converter": "Media Converter",
  "/lipsync": "Video & Lip Sync",
  "/ai-chat": "AI Assistant",
  "/billing": "Billing & Wallet",
  "/downloader": "Universal Downloader",
};

interface HeaderProps {
  userEmail?: string;
  onOpenSidebar?: () => void;
}

export function Header({ userEmail, onOpenSidebar }: HeaderProps) {
  const pathname = usePathname();
  const theme = useTheme((s) => s.theme);
  const toggleTheme = useTheme((s) => s.toggle);

  const title = PAGE_TITLES[pathname] ?? "Klassiq-Klones";
  const initials = (userEmail ?? "KK").slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-black/10 bg-background/95 backdrop-blur-xl">
      <div className="flex h-14 shrink-0 items-center gap-3 px-4 sm:px-6">
        {/* Mobile sidebar trigger */}
        <button
          type="button"
          onClick={() => onOpenSidebar?.()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Page title with breadcrumb prefix on desktop */}
        <div className="min-w-0 flex-1">
          <h1 className="flex min-w-0 shrink-0 items-center gap-1.5 text-base font-semibold text-foreground truncate">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Link href="/dashboard" className="hover:text-foreground transition-colors">
                Home
              </Link>
              <span className="mx-1.5 text-muted-foreground/60" aria-hidden="true">
                /
              </span>
            </span>
            <span className="truncate">{title}</span>
          </h1>
        </div>

        {/* Right: page actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-card p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            title={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

            <Link
              href="/downloader"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 px-2 text-xs font-semibold text-primary"
            >
              Downloader
            </Link>

            <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 px-2 text-xs font-semibold text-primary"
            title={userEmail ?? undefined}
          >
            {initials}
          </div>
        </div>
      </div>
    </header>
  );
}
