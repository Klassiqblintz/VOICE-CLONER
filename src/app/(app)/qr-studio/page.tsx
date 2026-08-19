import type { Metadata } from "next";
import { QrStudio } from "@/components/qr-studio/qr-studio";

export const metadata: Metadata = {
  title: "QR Studio — Free QR Code Generator Online",
  description:
    "Generate custom QR codes in your browser — colors, rounded modules, logo overlay and PDF export. Free, no uploads, no signup.",
};

export default function QrStudioPage() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          QR Studio
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Generate custom QR codes — colors, rounded corners, logo overlays and PDF export.
          Everything happens in your browser; nothing is uploaded.
        </p>
      </div>
      <QrStudio />
    </div>
  );
}