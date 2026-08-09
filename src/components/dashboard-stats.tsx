"use client";

import { Mic, CheckCircle2, LoaderCircle } from "lucide-react";
import { useVoices } from "@/hooks/use-voices";

export function DashboardStats() {
  const { data: voices, isLoading } = useVoices();

  const ready = voices?.filter((v) => v.state === "trained" || v.state === "ready").length ?? 0;
  const training = (voices?.length ?? 0) - ready;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="glass-card rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15">
            <Mic className="h-4 w-4 text-violet-300" />
          </span>
          {isLoading && <LoaderCircle className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
        <p className="text-3xl font-bold">{voices?.length ?? "—"}</p>
        <p className="text-sm text-muted-foreground">Total cloned voices</p>
      </div>
      <div className="glass-card rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </span>
          {isLoading && <LoaderCircle className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
        <p className="text-3xl font-bold">{ready}</p>
        <p className="text-sm text-muted-foreground">Ready for the studio</p>
      </div>
      <div className="glass-card rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15">
            <LoaderCircle className="h-4 w-4 text-amber-400" />
          </span>
          {isLoading && <LoaderCircle className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
        <p className="text-3xl font-bold">{training}</p>
        <p className="text-sm text-muted-foreground">Still training</p>
      </div>
    </div>
  );
}