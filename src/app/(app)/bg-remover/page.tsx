import type { Metadata } from "next";
import { BgRemover } from "@/components/bg-remover/bg-remover";
import { WASMErrorBoundary } from "@/components/error-boundary";

export const metadata: Metadata = {
  title: "Background Remover — Remove Image Backgrounds Online",
  description:
    "Free AI background removal in your browser. No uploads, no signup. Uses ONNX models running locally for privacy.",
};

export default function BgRemoverPage() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Background Remover
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Remove backgrounds from images using AI — entirely in your browser.
          Choose model, device and output format. Nothing is uploaded.
        </p>
      </div>
      <WASMErrorBoundary name="AI Model">
        <BgRemover />
      </WASMErrorBoundary>
    </div>
  );
}