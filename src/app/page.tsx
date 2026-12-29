import { getOptionalUser } from "@/lib/auth";
import { listInworldVoices, resolveInworldApiKey } from "@/lib/inworld";
import { LandingPage, type PreviewVoice } from "@/components/landing/landing-page";

export const dynamic = "force-dynamic";

async function loadPreviewVoices(): Promise<PreviewVoice[]> {
  try {
    const apiKey = resolveInworldApiKey();
    const { voices } = await listInworldVoices(apiKey, { pageSize: 20 });
    return voices
      .filter((v) => Boolean(v.previewUrl || v.preview_file_url))
      .slice(0, 6)
      .map((v) => ({
        id: v.id,
        name: v.name,
        description: v.description ?? v.tagline ?? undefined,
        language: v.language,
        previewUrl: v.previewUrl ?? v.preview_file_url,
      }));
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const [session, previewVoices] = await Promise.all([
    getOptionalUser(),
    loadPreviewVoices(),
  ]);

  return <LandingPage session={Boolean(session)} previewVoices={previewVoices} />;
}
