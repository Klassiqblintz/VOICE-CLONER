"use client";

import { useEffect, useState } from "react";
import { Mic, Layers, Zap, LoaderCircle } from "lucide-react";
import { useVoices } from "@/hooks/use-voices";
import { cn } from "@/lib/utils";

interface StatItemProps {
  icon: typeof Mic;
  label: string;
  value: number | null;
}

function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}

export function CompactStats() {
  const { data: voices, isLoading: voicesLoading } = useVoices();
  const [generations, setGenerations] = useState<number | null>(null);
  const [credits, setCredits] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [analyticsRes, walletRes] = await Promise.all([
          fetch("/api/analytics"),
          fetch("/api/wallet"),
        ]);
        if (cancelled) return;

        if (analyticsRes.ok) {
          const json = await analyticsRes.json().catch(() => ({}));
          setGenerations(json.totalGenerations ?? 0);
        } else {
          setGenerations(0);
        }

        if (walletRes.ok) {
          const json = await walletRes.json().catch(() => ({}));
          setCredits(json.wallet?.availableCredits ?? 0);
        } else {
          setCredits(0);
        }
      } catch {
        if (!cancelled) {
          setGenerations(0);
          setCredits(0);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const myVoices = voices?.length ?? 0;
  const loading = voicesLoading || generations === null || credits === null;

  const items: StatItemProps[] = [
    { icon: Mic, label: "My Voices", value: loading ? null : myVoices },
    { icon: Layers, label: "Generations", value: loading ? null : generations },
    { icon: Zap, label: "Credits", value: loading ? null : credits },
  ];

  return (
    <div className="glass-card flex items-stretch divide-x divide-border rounded-2xl">
      {items.map((item) => (
        <StatItem key={item.label} {...item} />
      ))}
    </div>
  );
}

function StatItem({ icon: Icon, label, value }: StatItemProps) {
  return (
    <div className={cn("flex flex-1 items-center justify-center gap-2 px-2 py-3.5 sm:gap-3 sm:px-4")}>
      <Icon className="h-5 w-5 shrink-0 text-primary sm:h-6 sm:w-6" />
      <div className="flex min-w-0 flex-col items-start leading-none">
        <p className="text-lg font-bold leading-none sm:text-xl">
          {value === null ? (
            <LoaderCircle
              className="h-4 w-4 animate-spin text-muted-foreground"
              aria-label="Loading"
            />
          ) : (
            formatNumber(value)
          )}
        </p>
        <p className="mt-1.5 text-[11px] leading-none text-muted-foreground sm:text-xs">{label}</p>
      </div>
    </div>
  );
}
