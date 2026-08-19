import type { Metadata } from "next";
import Link from "next/link";
import { AudioWaveform, ArrowRight } from "lucide-react";
import { getOptionalUser } from "@/lib/auth";
import { ImageCombiner } from "@/components/image-combiner/image-combiner";
import { ThemeToggleButton } from "@/components/theme-toggle-button";

export const metadata: Metadata = {
  title: "Image Combiner — Merge & Combine Images Online",
  description:
    "Combine, merge and stitch images into one picture in your browser. Horizontal, vertical and grid layouts, with no uploads and no signup.",
};

export default async function ImageCombinerPage() {
  const session = await getOptionalUser();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-black/10 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground">
              <AudioWaveform className="h-5 w-5 text-background" />
            </span>
            <span className="text-lg font-bold tracking-tight text-foreground">Klassiq-Klones</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggleButton />
            {session ? (
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:opacity-90"
              >
                Go to Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden h-10 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:opacity-90"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Image Combiner
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Merge photos, screenshots and pictures into one image — side by side, stacked, or in a
            grid. Everything stays in your browser; nothing is uploaded.
          </p>
        </div>

        <ImageCombiner />
      </main>

      <footer className="border-t border-black/10 bg-muted/40">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
          <div className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} Klassiq-Klones
          </div>
          <nav className="flex items-center gap-6 text-sm text-muted-foreground">
            <Link href="/" className="transition-colors hover:text-foreground">
              Home
            </Link>
            <Link href="/dashboard" className="transition-colors hover:text-foreground">
              Dashboard
            </Link>
            <Link href="/login" className="transition-colors hover:text-foreground">
              Log in
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}