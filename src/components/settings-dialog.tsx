"use client";

import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/store/toast";
import { ReferralCard } from "@/components/referral-card";

export function SettingsDialog({
  open,
  onOpenChange,
  userEmail,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userEmail?: string;
}) {
  const [apiKey, setApiKey] = useState("");
  const [hasKey, setHasKey] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const checking = !loaded;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/user/apikey")
      .then(async (res) => {
        const json = await res.json();
        if (!cancelled) {
          setHasKey(json.hasKey ?? false);
          setApiKey("");
          setLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHasKey(false);
          setLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  async function saveKey() {
    if (!apiKey.trim() && !hasKey) return;
    setSaving(true);
    try {
      const res = await fetch("/api/user/apikey", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to save key");
      setHasKey(json.hasKey);
      setApiKey("");
      toast(json.hasKey ? "API key saved" : "API key removed", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to save API key", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Account Settings"
      description={userEmail ?? ""}
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <p className="text-sm text-muted-foreground">
            Add your own <span className="font-medium text-foreground">Fish Audio API key</span> to
            use your account&apos;s credits. Leave empty and save to fall back to the app&apos;s shared key.
            The key is stored in your local database and never sent back to the browser after
            saving.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="fish-key" className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-muted-foreground" />
            Fish Audio API Key
          </Label>
          <Input
            id="fish-key"
            type="password"
            placeholder={hasKey ? "•••••••••••• (key saved — enter new to replace)" : "Paste your Fish Audio API key"}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            disabled={checking || saving}
            autoComplete="off"
          />
          <p className="text-xs text-muted-foreground">
            {checking
              ? "Checking your saved key…"
              : hasKey
                ? "Status: a personal key is saved and will override the shared key."
                : "Status: using the app's shared key."}
          </p>
        </div>

        <div className="flex justify-end gap-2">
          {hasKey && (
            <Button
              variant="ghost"
              onClick={saveKey}
              disabled={saving || checking}
              loading={saving}
            >
              Remove key
            </Button>
          )}
          <Button onClick={saveKey} disabled={saving || checking || (!apiKey && !hasKey)} loading={saving}>
            Save key
          </Button>
        </div>

        <ReferralCard />
      </div>
    </Dialog>
  );
}