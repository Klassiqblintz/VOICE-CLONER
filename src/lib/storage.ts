import { createClient } from "@supabase/supabase-js";

const BUCKET = "voice-samples";

async function fetchWithRetry(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const withTimeout = async () => fetch(input, { ...init, signal: AbortSignal.timeout(120_000) });
  try {
    return await withTimeout();
  } catch (e) {
    if (e instanceof TypeError && e.cause && typeof e.cause === "object" && "code" in e.cause && (e.cause as { code: string }).code === "ECONNRESET") {
      return withTimeout();
    }
    throw e;
  }
}

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: fetchWithRetry } }
);

export async function ensureBucket(): Promise<void> {
  const { data: buckets } = await admin.storage.listBuckets();
  if (buckets?.some((b) => b.name === BUCKET)) return;

  const { error } = await admin.storage.createBucket(BUCKET, {
    public: false,
  });
  if (error && !error.message.includes("already exists")) {
    throw error;
  }
}

export async function uploadSample(path: string, file: File): Promise<void> {
  await ensureBucket();
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error } = await admin.storage.from(BUCKET).upload(path, buffer, {
    contentType: file.type,
    upsert: true,
  });
  if (error) throw error;
}

export async function createSampleUploadUrl(path: string): Promise<string> {
  await ensureBucket();
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) throw error ?? new Error("Could not create upload URL");
  return data.signedUrl;
}

export async function downloadSample(path: string): Promise<{ blob: Blob; size: number }> {
  const { data, error } = await admin.storage.from(BUCKET).download(path);
  if (error || !data) throw error ?? new Error("Sample file missing in storage");
  return { blob: data, size: data.size };
}

export async function getSampleUrl(path: string): Promise<string | null> {
  const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) return null;
  return data.signedUrl;
}

export async function getSignedUrlWithName(
  path: string,
  downloadName?: string
): Promise<string | null> {
  const { data, error } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(path, 3600, downloadName ? { download: downloadName } : undefined);
  if (error) return null;
  return data.signedUrl;
}

export async function uploadGenerationFile(path: string, blob: Blob): Promise<void> {
  await ensureBucket();
  const buffer = Buffer.from(await blob.arrayBuffer());
  const { error } = await admin.storage.from(BUCKET).upload(path, buffer, {
    contentType: blob.type || "audio/mpeg",
    upsert: false,
  });
  if (error) throw error;
}

export async function deleteFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await admin.storage.from(BUCKET).remove(paths);
  if (error) {
    console.warn("Failed to remove files from storage:", error.message);
  }
}

export async function deleteSample(path: string): Promise<void> {
  const { error } = await admin.storage.from(BUCKET).remove([path]);
  if (error) {
    // Deleting a missing object is not fatal.
    console.warn("Failed to remove sample from storage:", error.message);
  }
}