"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AudioWaveform,
  LayoutDashboard,
  Mic,
  Settings,
  SlidersHorizontal,
  AudioLines,
  Bot,
  Clapperboard,
  FileText,
  Images,
  QrCode,
  ScanText,
  Scissors,
  Shrink,
  Zap,
  Wallet,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Smile,
  Sparkles,
  Mic2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { SettingsDialog } from "@/components/settings-dialog";
import { toast } from "@/store/toast";
import { useTheme } from "@/store/theme";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/klassiq-voice", label: "Klassiq Voice", icon: Sparkles },
  { href: "/clone", label: "Clone Voice", icon: Mic },
  { href: "/studio", label: "Studio", icon: SlidersHorizontal },
  { href: "/visualizer", label: "Visualizer", icon: AudioLines },
  { href: "/image-combiner", label: "Image Combiner", icon: Images },
  { href: "/qr-studio", label: "QR Studio", icon: QrCode },
  { href: "/compressor", label: "Compressor", icon: Shrink },
  { href: "/pdf-tools", label: "PDF Tools", icon: Scissors },
  { href: "/transcribe", label: "Transcribe", icon: FileText },
  { href: "/bg-remover", label: "BG Remover", icon: Zap },
  { href: "/image-to-text", label: "Image to Text", icon: ScanText },
  { href: "/media-converter", label: "Media Converter", icon: Clapperboard },
  { href: "/lipsync", label: "Lip Sync", icon: Smile },
  { href: "/ai-chat", label: "AI Chat", icon: Bot },
  { href: "/billing", label: "Billing", icon: Wallet },
];

export function Sidebar({ userEmail }: { userEmail?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const theme = useTheme((s) => s.theme);
  const toggleTheme = useTheme((s) => s.toggle);

  const isAuthPage = pathname === "/login" || pathname === "/register";

  if (isAuthPage) return null;

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast("Signed out", "info");
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <button
        onClick={() => setSidebarOpen(true)}
        className="fixed top-4 left-4 z-50 md:hidden p-2 rounded-lg bg-card border border-border shadow-lg hover:bg-muted transition-colors"
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity md:hidden",
          sidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={cn(
          "fixed top-0 left-0 z-50 h-full w-64 border-r border-black/10 bg-background/95 backdrop-blur-xl transition-transform duration-300 ease-in-out flex flex-col md:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
        aria-label="Navigation"
      >
        <div className="flex h-16 items-center justify-between px-4 border-b border-black/10">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground">
              <AudioWaveform className="h-5 w-5 text-background" />
            </span>
            <span className="text-lg font-bold tracking-tight text-foreground">Klassiq-Klones</span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden p-1.5 rounded-lg hover:bg-muted transition-colors"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-black/10 p-4 space-y-2">
          <button
            onClick={() => setSettingsOpen(true)}
            className={cn(
              "w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Settings className="h-5 w-5 shrink-0" />
            Settings
          </button>
          <button
            onClick={toggleTheme}
            className={cn(
              "w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {theme === "dark" ? (
              <Sun className="h-5 w-5 shrink-0" />
            ) : (
              <Moon className="h-5 w-5 shrink-0" />
            )}
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
          <button
            onClick={handleSignOut}
            className={cn(
              "w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              "text-muted-foreground hover:bg-muted hover:text-destructive"
            )}
          >
            <LogOut className="h-5 w-5 shrink-0" />
            Log out
          </button>
        </div>
      </aside>

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} userEmail={userEmail} />
    </>
  );
}