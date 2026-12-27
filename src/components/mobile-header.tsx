"use client";

import { useState } from "react";
import Link from "next/link";
import { AudioWaveform, Bell, Menu, Search } from "lucide-react";
import { SearchOverlay } from "@/components/search-overlay";
import { NotificationPanel } from "@/components/notification-panel";

interface MobileHeaderProps {
  userEmail?: string;
  onOpenSidebar?: () => void;
}

const iconBtn =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

export function MobileHeader({ userEmail, onOpenSidebar }: MobileHeaderProps) {
  const initials = (userEmail ?? "KK").slice(0, 2).toUpperCase();
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-black/10 bg-background/95 backdrop-blur-xl md:hidden">
      <div className="flex h-14 shrink-0 items-center gap-1 px-3">
        {/* Hamburger — opens the navigation drawer */}
        <button
          type="button"
          onClick={() => onOpenSidebar?.()}
          className={iconBtn}
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Compact brand */}
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-foreground">
            <AudioWaveform className="h-3.5 w-3.5 text-background" />
          </span>
          <span className="truncate text-sm font-bold tracking-tight text-foreground">
            Klassiq-Klones
          </span>
        </Link>

        <div className="min-w-0 flex-1" />

        {/* Search */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className={iconBtn}
          aria-label="Search"
        >
          <Search className="h-5 w-5" />
        </button>

        {/* Notifications */}
        <button
          type="button"
          onClick={() => setNotificationsOpen(true)}
          className={`${iconBtn} relative`}
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5" />
          <span
            className="pointer-events-none absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-primary text-xs"
            aria-hidden="true"
          />
        </button>

        {/* Account */}
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 px-2 text-xs font-semibold text-primary"
          title={userEmail ?? undefined}
        >
          {initials}
        </div>

        <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
        <NotificationPanel open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
      </div>
    </header>
  );
}
