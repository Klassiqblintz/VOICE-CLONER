export type Platform = "instagram" | "youtube" | "facebook" | "x";

export interface DownloaderFormat {
  formatId: string;
  quality: string;
  mimeType: string;
  downloadUrl: string;
  fileSize?: number;
  requiresHeaders?: boolean;
  note?: string;
}

export interface DownloaderResult {
  platform: Platform;
  title?: string;
  thumbnail?: string;
  duration?: number;
  formats: DownloaderFormat[];
}

export interface ProviderResponse {
  ok: boolean;
  data?: DownloaderResult;
  error?: string;
  errorType?: string;
}
