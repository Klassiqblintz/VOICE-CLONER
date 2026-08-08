"use client";

import { Mic, CheckCircle2, LoaderCircle } from "lucide-react";
import { useVoices } from "@/hooks/use-voices";

export function DashboardStats() {
  const { data: voices, isLoading } = useVoices();

  const ready = voices?.filter((v) => v.state === "trained" || v.state === "ready").length ?? 0;
  const training = (voices?.length ?? 0) - ready;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <Mic className="h-5 w-5 text-purple-400" />
          {isLoading && <LoaderCircle className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
        <p className="text-3xl font-bold">{voices?.length ?? "—"}</p>
        <p className="text-sm text-muted-foreground">Total cloned voices</p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <CheckCircle2 className="h-5 w-5 text-emerald-400" />
          {isLoading && <LoaderCircle className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
        <p className="text-3xl font-bold">{ready}</p>
        <p className="text-sm text-muted-foreground">Ready for the studio</p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <LoaderCircle className="h-5 w-5 text-amber-400" />
          {isLoading && <LoaderCircle className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
        <p className="text-3xl font-bold">{training}</p>
        <p className="text-sm text-muted-foreground">Still training</p>
      </div>
    </div>
  );
}