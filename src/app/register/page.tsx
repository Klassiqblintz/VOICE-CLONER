import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AudioWaveform } from "lucide-react";
import { RegisterForm } from "@/components/auth/register-form";
import GoogleButton from "@/components/auth/google-button";

export const metadata: Metadata = { title: "Create account — Klassiq-Klones" };

const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="relative w-full max-w-md">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground">
            <AudioWaveform className="h-5 w-5 text-background" />
          </span>
          <span className="text-xl font-bold tracking-tight text-foreground">Klassiq-Klones</span>
        </Link>

        <div className="glass-card rounded-2xl p-8">
          <h1 className="text-xl font-semibold">Create your account</h1>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">Start cloning your voice today</p>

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
            <RegisterForm />
          </Suspense>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-primary hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}