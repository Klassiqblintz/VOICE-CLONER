import type { Metadata } from "next";
import { VisualizerPage } from "@/components/visualizer/visualizer-page";

export const metadata: Metadata = { title: "Visualizer — Klassiq-Klones" };

export default function VisualizerRoute() {
  return <VisualizerPage />;
}
