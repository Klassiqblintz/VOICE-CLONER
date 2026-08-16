"use client";

import { useEffect, useState } from "react";
import { Loader2, AlertTriangle } from "lucide-react";
import { SharePlayer } from "@/components/share/share-player";

export function VoiceDemoPlayer({
  voiceId,
  shareToken,
  fileName,
}: {
  voiceId: string;
  shareToken: string;
  fileName: string;
}) {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/voices/${voiceId}/preview?share=${shareToken}`, { method: "POST" })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) throw new Error(json.error ?? "Could not prepare demo");
        setAudioUrl(json.audioUrl as string);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [voiceId, shareToken]);

  if (audioUrl) {
    return <SharePlayer audioUrl={audioUrl} downloadUrl={audioUrl} fileName={fileName} />;
  }

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="flex h-12 items-center justify-center gap-2 text-sm text-muted-foreground">
        {error ? (
          <>
            <AlertTriangle className="h-4 w-4 text-destructive" /> Could not prepare the demo.
            Try again later.
          </>
        ) : (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Preparing demo…
          </>
        )}
      </div>
    </div>
  );
}