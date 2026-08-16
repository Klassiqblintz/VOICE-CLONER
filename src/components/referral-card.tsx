"use client";

import { useEffect, useState } from "react";
import { Gift, Copy, Check, Users } from "lucide-react";
import { toast } from "@/store/toast";

export function ReferralCard() {
  const [url, setUrl] = useState<string | null>(null);
  const [referredCount, setReferredCount] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/user/referral")
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (cancelled || !res.ok) return;
        setUrl(`${window.location.origin}${json.url}`);
        setReferredCount(json.referredCount ?? 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function copyLink() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast("Referral link copied", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Could not copy the link", "error");
    }
  }

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-medium">
          <Gift className="h-4 w-4 text-muted-foreground" /> Invite friends
        </h3>
        {referredCount !== null && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users className="h-3.5 w-3.5" /> {referredCount} {referredCount === 1 ? "friend" : "friends"} joined
          </span>
        )}
      </div>
      <p className="mb-3 text-sm text-muted-foreground">
        Share your link — friends who sign up through it get a head start, and rewards are on the
        way.
      </p>
      <div className="flex gap-2">
        <input
          readOnly
          value={url ?? "Loading your link…"}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          onClick={copyLink}
          disabled={!url}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
        >
          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}