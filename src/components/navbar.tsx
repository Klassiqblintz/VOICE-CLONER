"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AudioWaveform, LayoutDashboard, Mic, Settings, SlidersHorizontal, AudioLines, Scissors, Bot, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { SettingsDialog } from "@/components/settings-dialog";
import { toast } from "@/store/toast";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/clone", label: "Clone Voice", icon: Mic },
  { href: "/studio", label: "Studio", icon: SlidersHorizontal },
  { href: "/visualizer", label: "Visualizer", icon: AudioLines },
  { href: "/audio-lab", label: "Audio Lab", icon: Scissors },
  { href: "https://ghostgpt.io", label: "AI Chat", icon: Bot, external: true },
];

const mobileNavItems = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/clone", label: "Clone", icon: Mic },
  { href: "/studio", label: "Studio", icon: SlidersHorizontal },
  { href: "/visualizer", label: "Visualizer", icon: AudioLines },
  { href: "/audio-lab", label: "Audio Lab", icon: Scissors },
  { href: "https://ghostgpt.io", label: "AI Chat", icon: Bot, external: true },
];

export function Navbar({ userEmail }: { userEmail?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [settingsOpen, setSettingsOpen] = useState(false);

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
      <header className="sticky top-0 z-40 border-b border-black/10 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground">
              <AudioWaveform className="h-5 w-5 text-background" />
            </span>
            <span className="text-lg font-bold tracking-tight text-foreground">Klassiq-Klones</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = !item.external && pathname === item.href;
              const cls = cn(
                "flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              );
              return item.external ? (
                <a
                  key={item.href}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cls}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </a>
              ) : (
                <Link key={item.href} href={item.href} className={cls}>
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSettingsOpen(true)}
              className="flex h-9 items-center gap-2 rounded-full border border-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Settings</span>
            </button>
            <button
              onClick={handleSignOut}
              className="flex h-9 items-center gap-2 rounded-full border border-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>

        <nav className="flex items-center gap-1 border-t border-black/10 px-3 py-2 md:hidden">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = !item.external && pathname === item.href;
            const cls = cn(
              "flex min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-1.5 py-2 text-[11px] font-medium transition-colors",
              active
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            );
            return item.external ? (
              <a
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className={cls}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {item.label}
              </a>
            ) : (
              <Link key={item.href} href={item.href} className={cls}>
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} userEmail={userEmail} />
    </>
  );
}