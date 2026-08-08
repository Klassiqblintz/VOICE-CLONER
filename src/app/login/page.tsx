import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AudioWaveform } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import GoogleButton from "@/components/auth/google-button";

export const metadata: Metadata = { title: "Log in — Klassiq-Klones" };

const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 to-emerald-500 shadow-lg shadow-purple-950/40">
            <AudioWaveform className="h-5 w-5 text-white" />
          </span>
          <span className="text-xl font-bold tracking-tight">
            Klassiq<span className="bg-gradient-to-r from-purple-400 to-emerald-400 bg-clip-text text-transparent">-Klones</span>
          </span>
        </Link>

        <div className="rounded-2xl border border-border bg-card p-8 shadow-2xl shadow-black/30">
          <h1 className="text-xl font-semibold">Welcome back</h1>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">Log in to your voice studio</p>

          <Suspense fallback={null}>
            <GoogleButton enabled={googleEnabled} />
          </Suspense>

          {googleEnabled && (
            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs uppercase tracking-wider text-muted-foreground">or</span>
              <div className="h-px flex-1 bg-border" />
            </div>
          )}

          <Suspense>
            <LoginForm />
          </Suspense>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            No account yet?{" "}
            <Link href="/register" className="font-medium text-primary hover:underline">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}