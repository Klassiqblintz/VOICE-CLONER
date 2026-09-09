import type { Metadata } from "next";
import { PdfTools } from "@/components/pdf-tools/pdf-tools";

export const metadata: Metadata = {
  title: "PDF Tools — Merge, Convert, Fillable Forms Online",
  description:
    "Merge, split, rotate and reorder PDFs. Convert PDF to images or Word, images to PDF, and create or fill PDF forms in your browser. Free, no uploads, no signup.",
};

export default function PdfToolsPage() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          PDF Tools
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Merge PDFs, split and extract pages, convert PDF to images or Word, turn images into a PDF,
          or create and fill PDF forms — all in your browser. Nothing is uploaded; your files never
          leave your device.
        </p>
      </div>
      <PdfTools />
    </div>
  );
}