import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BarChart3, Mic, Layers, Save, FileText, Wallet } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Usage — Klassiq-Klones" };
export const dynamic = "force-dynamic";

export default async function UsagePage() {
  const user = await auth();

  const [voices, generations, presets, scripts, wallet] = await Promise.all([
    prisma.voice.count({ where: { userId: user?.id } }),
    prisma.generation.count({ where: { userId: user?.id } }),
    prisma.preset.count({ where: { userId: user?.id } }),
    prisma.script.count({ where: { userId: user?.id } }),
    prisma.wallet.findUnique({ where: { userId: user?.id } }),
  ]);

  const stats = [
    { label: "Voices", value: voices, icon: Mic, href: "/library" },
    { label: "Generations", value: generations, icon: Layers, href: "/studio?tab=history" },
    { label: "Presets", value: presets, icon: Save, href: "/studio" },
    { label: "Scripts", value: scripts, icon: FileText, href: "/studio" },
    { label: "Credits left", value: wallet?.availableCredits ?? 0, icon: Wallet, href: "/billing" },
    { label: "Credits spent", value: wallet?.lifetimeSpentCredits ?? 0, icon: BarChart3, href: "/billing" },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center gap-3">
        <Link
          href="/dashboard"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:bg-muted"
          aria-label="Back to dashboard"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground">
            <BarChart3 className="h-5 w-5 text-background" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Usage</h1>
            <p className="text-sm text-muted-foreground capitalize">
              {wallet?.tier ?? "free"} plan
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="glass-card glass-card-hover flex items-center gap-3 rounded-2xl p-5"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <s.icon className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-2xl font-semibold">{s.value}</span>
              <span className="text-xs text-muted-foreground">{s.label}</span>
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
