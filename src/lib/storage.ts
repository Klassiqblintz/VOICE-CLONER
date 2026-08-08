import { createClient } from "@supabase/supabase-js";

const BUCKET = "voice-samples";

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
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

export async function getSampleUrl(path: string): Promise<string | null> {
  const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) return null;
  return data.signedUrl;
}

export async function deleteSample(path: string): Promise<void> {
  const { error } = await admin.storage.from(BUCKET).remove([path]);
  if (error) {
    // Deleting a missing object is not fatal.
    console.warn("Failed to remove sample from storage:", error.message);
  }
}