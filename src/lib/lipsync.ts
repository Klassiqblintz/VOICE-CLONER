const SPACE_URL = process.env.LIPSYNC_SPACE_URL?.replace(/\/+$/, "");

export class SpaceNotConfiguredError extends Error {
  constructor() {
    super(
      "Lipsync worker is not configured yet. Set LIPSYNC_SPACE_URL (e.g. https://username-wav2lip-space.hf.space) in .env.local."
    );
    this.name = "SpaceNotConfiguredError";
  }
}

export interface SpaceJobStatus {
  status: "queued" | "running" | "done" | "error";
  error?: string;
  result_url?: string;
}

export async function enqueueLipsyncJob(
  videoBlob: Blob,
  videoName: string,
  audioBlob: Blob
): Promise<string> {
  if (!SPACE_URL) throw new SpaceNotConfiguredError();

  const form = new FormData();
  form.append("video", videoBlob, videoName);
  form.append("audio", audioBlob, "audio.mp3");

  const res = await fetch(`${SPACE_URL}/jobs`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(180_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.job_id) {
    throw new Error(json.detail ?? `Lipsync worker rejected the job (${res.status})`);
  }
  return json.job_id as string;
}

export async function getSpaceJobStatus(jobId: string): Promise<SpaceJobStatus> {
  if (!SPACE_URL) throw new SpaceNotConfiguredError();

  const res = await fetch(`${SPACE_URL}/job/${encodeURIComponent(jobId)}`, {
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.detail ?? `Could not query lipsync worker (${res.status})`);
  }
  return json as SpaceJobStatus;
}

export async function downloadSpaceResult(url: string): Promise<Blob> {
  const res = await fetch(url, { signal: AbortSignal.timeout(180_000) });
  if (!res.ok) throw new Error("Could not download the lipsynced video");
  return res.blob();
}
