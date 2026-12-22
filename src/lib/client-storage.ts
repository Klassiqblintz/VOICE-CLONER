export interface UploadedSample {
  samplePath: string;
  fileName: string;
  size: number;
}

export async function uploadSampleDirect(file: File): Promise<UploadedSample> {
  const extension = (file.name.split(".").pop() ?? "").toLowerCase().replace(/^\./, "");
  const presign = await fetch("/api/voices/clone/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ extension, size: file.size }),
    signal: AbortSignal.timeout(30_000),
  });
  const presignJson = await presign.json().catch(() => ({}));
  if (!presign.ok) {
    throw new Error(presignJson.error ?? "Could not prepare upload");
  }

  const upload = await putWithRetry(presignJson.uploadUrl as string, file);
  if (!upload.ok) {
    throw new Error("Upload to storage failed — please try again");
  }

  return {
    samplePath: presignJson.samplePath as string,
    fileName: file.name,
    size: file.size,
  };
}

async function putWithRetry(url: string, file: File): Promise<Response> {
  let last: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
        signal: AbortSignal.timeout(180_000),
      });
      if (res.ok || attempt === 2) return res;
      last = new Error(`Upload failed with status ${res.status}`);
    } catch (e) {
      last = e instanceof Error ? e : new Error("Upload failed");
    }
    await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
  }
  throw last ?? new Error("Upload to storage failed");
}
