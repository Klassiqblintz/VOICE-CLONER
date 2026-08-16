"use client";

import { useEffect, useState } from "react";
import { BarChart3, LoaderCircle, FileAudio, Type, Clock } from "lucide-react";

interface Analytics {
  totalGenerations: number;
  totalWords: number;
  totalMinutes: number;
  daily: { date: string; count: number }[];
  topVoices: { title: string; count: number }[];
}

export function ActivityCard() {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/analytics")
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok) setData(json);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="glass-card flex h-48 items-center justify-center rounded-2xl text-muted-foreground">
        <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Loading activity…
      </div>
    );
  }

  if (!data) return null;

  const days = data.daily.slice(-14);
  const max = Math.max(1, ...days.map((d) => d.count));

  return (
    <div className="glass-card rounded-2xl p-5">
      <h3 className="mb-4 flex items-center gap-2 font-medium">
        <BarChart3 className="h-4 w-4 text-muted-foreground" /> Activity — last 14 days
      </h3>

      <div className="mb-5 grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-border bg-muted/40 p-3">
          <FileAudio className="mb-1.5 h-4 w-4 text-muted-foreground" />
          <p className="text-xl font-bold">{data.totalGenerations}</p>
          <p className="text-[11px] text-muted-foreground">generations (30d)</p>
        </div>
        <div className="rounded-xl border border-border bg-muted/40 p-3">
          <Type className="mb-1.5 h-4 w-4 text-muted-foreground" />
          <p className="text-xl font-bold">{data.totalWords.toLocaleString()}</p>
          <p className="text-[11px] text-muted-foreground">words spoken</p>
        </div>
        <div className="rounded-xl border border-border bg-muted/40 p-3">
          <Clock className="mb-1.5 h-4 w-4 text-muted-foreground" />
          <p className="text-xl font-bold">{data.totalMinutes}</p>
          <p className="text-[11px] text-muted-foreground">audio minutes</p>
        </div>
      </div>

      <div className="flex h-24 items-end gap-1">
        {days.map((d) => (
          <div key={d.date} className="group relative flex flex-1 flex-col items-center">
            <div
              className="w-full rounded-t-sm bg-foreground/70 transition-colors group-hover:bg-foreground"
              style={{ height: `${Math.max(4, (d.count / max) * 96)}px` }}
            />
            <span className="pointer-events-none absolute -top-7 whitespace-nowrap rounded bg-foreground px-1.5 py-0.5 text-[10px] text-background opacity-0 transition-opacity group-hover:opacity-100">
              {d.count}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
        <span>{days[0]?.date}</span>
        <span>{days[days.length - 1]?.date}</span>
      </div>

      {data.topVoices.length > 0 && (
        <div className="mt-4 border-t border-border pt-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Most used voices
          </p>
          <div className="space-y-1.5">
            {data.topVoices.map((v) => (
              <div key={v.title} className="flex items-center justify-between text-sm">
                <span className="min-w-0 truncate text-muted-foreground">{v.title}</span>
                <span className="ml-3 shrink-0 font-medium">{v.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}