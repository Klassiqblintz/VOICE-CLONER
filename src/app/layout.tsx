import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/app/providers";
import { Toaster } from "@/components/ui/toaster";
import { ThemeInit } from "@/components/theme-init";
import { ErrorBoundary, HydrationErrorBoundary } from "@/components/error-boundary";
import { NativeInit } from "@/components/native-init";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Klassiq-Klones — Voice Cloning Studio",
  description: "Instant voice cloning and text-to-speech studio powered by Fish Audio s2.1-pro.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Klassiq",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background overflow-x-clip">
        <ThemeInit />
        <Providers>
          <ErrorBoundary name="Root">
            <HydrationErrorBoundary>
              <div className="relative z-10 flex flex-1 flex-col overflow-x-clip">{children}</div>
              <NativeInit />
              <Toaster />
            </HydrationErrorBoundary>
          </ErrorBoundary>
        </Providers>
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator){addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}))}`,
          }}
        />
      </body>
    </html>
  );
}