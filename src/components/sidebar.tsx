"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useTheme } from "@/store/theme";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/store/toast";
import { SettingsDialog } from "@/components/settings-dialog";
import {
  AudioWaveform,
  ArrowLeftRight,
  BarChart3,
  Bot,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  FileText,
  Images,
  Library,
  LayoutDashboard,
  LogOut,
  Mic,
  Moon,
  QrCode,
  ScanText,
  Scissors,
  Settings,
  Shrink,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Download,
  Sun,
  Wallet,
  X,
  Zap,
  AudioLines,
} from "lucide-react";

// Grouped navigation for the redesigned sidebar
const navGroups = [
  {
    label: "WORKSPACE",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/klassiq-voice", label: "Klassiq Voice", icon: Sparkles },
      { href: "/clone", label: "Voice Cloning", icon: Mic },
      { href: "/library", label: "Voice Library", icon: Library },
      { href: "/compare", label: "A/B Compare", icon: ArrowLeftRight },
      { href: "/studio", label: "Voice Studio", icon: SlidersHorizontal },
      { href: "/visualizer", label: "Audio Visualizer", icon: AudioLines },
    ],
  },
  {
    label: "CREATIVE TOOLS",
    items: [
      { href: "/image-combiner", label: "Image Combiner", icon: Images },
      { href: "/qr-studio", label: "QR Studio", icon: QrCode },
      { href: "/compressor", label: "Image Compressor", icon: Shrink },
      { href: "/pdf-tools", label: "PDF Tools", icon: Scissors },
      { href: "/transcribe", label: "Transcription", icon: FileText },
      { href: "/bg-remover", label: "Background Remover", icon: Zap },
      { href: "/image-to-text", label: "Image to Text", icon: ScanText },
      { href: "/media-converter", label: "Media Converter", icon: Clapperboard },
      { href: "/lipsync", label: "Video & Lip Sync", icon: Smile },
      { href: "/ai-chat", label: "AI Assistant", icon: Bot },
      { href: "/downloader", label: "Downloader", icon: Download },
    ],
  },
  {
    label: "ACCOUNT",
    items: [
      { href: "/usage", label: "Usage", icon: BarChart3 },
      { href: "/billing", label: "Billing & Wallet", icon: Wallet },
    ],
  },
];

interface SidebarProps {
  userEmail?: string;
  /** Desktop rail collapsed to icon-only (~76px) */
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  /** Mobile drawer visibility (controlled by AppShell) */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function Sidebar({
  userEmail,
  isCollapsed = false,
  onToggleCollapse,
  open = false,
  onOpenChange,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const theme = useTheme((s) => s.theme);
  const toggleTheme = useTheme((s) => s.toggle);

  const isAuthPage = pathname === "/login" || pathname === "/register";

  if (isAuthPage) return null;

  const closeMobile = () => onOpenChange?.(false);
  const initials = (userEmail ?? "KK").slice(0, 2).toUpperCase();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast("Signed out", "info");
    router.push("/");
    router.refresh();
  }

  const bottomBtn =
    "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors text-muted-foreground hover:bg-muted hover:text-foreground";
  const collapsedCenter = isCollapsed ? "md:justify-center md:px-2" : "";
  const hideWhenCollapsed = isCollapsed ? "md:hidden" : "";

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity md:hidden",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={closeMobile}
        aria-hidden="true"
      />

      <aside
        className={cn(
          "fixed top-0 left-0 z-50 flex h-full w-64 flex-col border-r border-black/10 bg-background/95 backdrop-blur-xl",
          "transition-[width,transform] duration-300 ease-in-out",
          isCollapsed ? "md:w-[76px]" : "md:w-[256px]",
          open ? "translate-x-0" : "-translate-x-full",
          "md:translate-x-0"
        )}
        aria-label="Navigation"
      >
        {/* Logo and branding */}
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-black/10",
            isCollapsed ? "md:justify-center md:px-2" : "justify-between px-4"
          )}
        >
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-foreground">
              <AudioWaveform className="h-4 w-4 text-background" />
            </span>
            <span
              className={cn(
                "text-lg font-bold tracking-tight text-foreground",
                hideWhenCollapsed
              )}
            >
              Klassiq-Klones
            </span>
          </Link>
          {/* Mobile drawer close */}
          <button
            onClick={closeMobile}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Grouped navigation */}
        <nav
          className={cn(
            "flex-1 space-y-4 overflow-y-auto py-4",
            isCollapsed ? "md:px-2" : "px-3"
          )}
        >
          {navGroups.map((group) => (
            <div key={group.label}>
              <div
                className={cn(
                  "px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground",
                  hideWhenCollapsed
                )}
              >
                {group.label}
              </div>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={closeMobile}
                      title={item.label}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                        collapsedCenter
                      )}
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                      <span className={cn("truncate", hideWhenCollapsed)}>
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User profile and controls */}
        <div className="shrink-0 space-y-1 border-t border-black/10 p-3">
          <div
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2",
              collapsedCenter
            )}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
              {initials}
            </span>
            <span
              className={cn("truncate text-xs text-muted-foreground", hideWhenCollapsed)}
              title={userEmail ?? undefined}
            >
              {userEmail ?? "User"}
            </span>
          </div>

          <button
            onClick={() => setSettingsOpen(true)}
            className={cn(bottomBtn, collapsedCenter)}
          >
            <Settings className="h-5 w-5 shrink-0" />
            <span className={hideWhenCollapsed}>Settings</span>
          </button>

          <button
            onClick={toggleTheme}
            className={cn(bottomBtn, collapsedCenter)}
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
          >
            {theme === "dark" ? (
              <Sun className="h-5 w-5 shrink-0" />
            ) : (
              <Moon className="h-5 w-5 shrink-0" />
            )}
            <span className={hideWhenCollapsed}>
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </span>
          </button>

          <button
            onClick={handleSignOut}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors text-muted-foreground hover:bg-muted hover:text-destructive",
              collapsedCenter
            )}
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <span className={hideWhenCollapsed}>Log out</span>
          </button>

          {/* Desktop collapse/expand toggle */}
          <button
            onClick={() => onToggleCollapse?.()}
            className={cn(bottomBtn, "hidden md:flex", collapsedCenter)}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <ChevronRight className="h-5 w-5 shrink-0" />
            ) : (
              <ChevronLeft className="h-5 w-5 shrink-0" />
            )}
            <span className={hideWhenCollapsed}>
              {isCollapsed ? "Expand" : "Collapse"}
            </span>
          </button>
        </div>
      </aside>

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        userEmail={userEmail}
      />
    </>
  );
}
