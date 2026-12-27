"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AudioWaveform,
  LayoutDashboard,
  LayoutGrid,
  Mic,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface BottomNavProps {
  /** Opens the navigation drawer exposing the remaining tools */
  onOpenMore?: () => void;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/clone", label: "Clone", icon: Mic },
  { href: "/studio", label: "Studio", icon: SlidersHorizontal },
  { href: "/klassiq-voice", label: "Voices", icon: AudioWaveform },
];

export function BottomNav({ onOpenMore }: BottomNavProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-1 px-1 pb-2 pt-2.5 text-[10px] font-medium transition-colors",
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => onOpenMore?.()}
          className="flex flex-col items-center justify-center gap-1 px-1 pb-2 pt-2.5 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          aria-label="More tools — open navigation"
        >
          <LayoutGrid className="h-5 w-5" />
          More
        </button>
      </div>
    </nav>
  );
}
