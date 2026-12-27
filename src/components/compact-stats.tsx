"use client";

import { useEffect, useState } from "react";
import { AudioLines, LoaderCircle, Mic, Wallet } from "lucide-react";
import { useVoices } from "@/hooks/use-voices";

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
          if (!cancelled) setGenerations(json.totalGenerations ?? 0);
        } else if (!cancelled) {
          setGenerations(0);
        }

        if (walletRes.ok) {
          const json = await walletRes.json().catch(() => ({}));
          if (!cancelled) setCredits(json.wallet?.availableCredits ?? 0);
        } else if (!cancelled) {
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
    { icon: AudioLines, label: "Generations", value: loading ? null : generations },
    { icon: Wallet, label: "Credits", value: loading ? null : credits },
  ];

  return (
    <div className="glass-card grid grid-cols-3 divide-x divide-border rounded-2xl">
      {items.map((item) => (
        <StatItem key={item.label} {...item} />
      ))}
    </div>
  );
}

function StatItem({ icon: Icon, label, value }: StatItemProps) {
  return (
    <div className="flex flex-col items-center gap-1 px-2 py-4 sm:px-4">
      <Icon className="h-4 w-4 text-primary" />
      <p className="text-xl font-bold sm:text-2xl">
        {value === null ? (
          <LoaderCircle
            className="h-5 w-5 animate-spin text-muted-foreground"
            aria-label="Loading"
          />
        ) : (
          formatNumber(value)
        )}
      </p>
      <p className="text-[11px] text-muted-foreground sm:text-xs">{label}</p>
    </div>
  );
}
