"use client";

import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, Save, Trash2, Loader2, Sun, Moon, Bot, Mic2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/store/toast";
import { ReferralCard } from "@/components/referral-card";
import { usePresets } from "@/hooks/use-presets";
import { useTheme } from "@/store/theme";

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
  const [inworldApiKey, setInworldApiKey] = useState("");
  const [hasInworldKey, setHasInworldKey] = useState(false);
  const [inworldLoaded, setInworldLoaded] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const presets = usePresets();
  const theme = useTheme((s) => s.theme);
  const toggleTheme = useTheme((s) => s.toggle);

  const checking = !loaded;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/user/apikey")
      .then(async (res) => {
        const json = await res.json();
        if (!cancelled) {
          setHasKey(json["fish-audio"]?.hasKey ?? false);
          setHasInworldKey(json.inworld?.hasKey ?? false);
          setApiKey("");
          setInworldApiKey("");
          setLoaded(true);
          setInworldLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHasKey(false);
          setHasInworldKey(false);
          setLoaded(true);
          setInworldLoaded(true);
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
        body: JSON.stringify({ provider: "fish-audio", apiKey }),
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

  async function saveInworldKey() {
    if (!inworldApiKey.trim() && !hasInworldKey) return;
    setSaving(true);
    try {
      const res = await fetch("/api/user/apikey", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "inworld", apiKey: inworldApiKey }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to save Inworld key");
      setHasInworldKey(json.hasKey);
      setInworldApiKey("");
      toast(json.hasKey ? "Inworld API key saved" : "Inworld API key removed", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to save Inworld API key", "error");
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

        <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4">
          <Bot className="mt-0.5 h-5 w-5 shrink-0 text-cyan-600" />
          <p className="text-sm text-muted-foreground">
            Add your own <span className="font-medium text-foreground">Inworld API key</span> to
            enable <span className="font-medium text-foreground">Klassiq Voice</span> (realtime TTS, voice cloning, voice design).
            Leave empty and save to use the app&apos;s shared key.
            The key is stored encrypted in your database and never sent back to the browser after saving.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="inworld-key" className="flex items-center gap-2">
            <Mic2 className="h-4 w-4 text-muted-foreground" />
            Inworld API Key
          </Label>
          <Input
            id="inworld-key"
            type="password"
            placeholder={hasInworldKey ? "•••••••••••• (key saved — enter new to replace)" : "Paste your Inworld API key"}
            value={inworldApiKey}
            onChange={(e) => setInworldApiKey(e.target.value)}
            disabled={checking || saving || !inworldLoaded}
            autoComplete="off"
          />
          <p className="text-xs text-muted-foreground">
            {inworldLoaded
              ? hasInworldKey
                ? "Status: a personal key is saved and will override the shared key."
                : "Status: using the app&apos;s shared key."
              : "Checking your saved key…"}
          </p>
        </div>

        <div className="flex justify-end gap-2">
          {hasInworldKey && (
            <Button
              variant="ghost"
              onClick={saveInworldKey}
              disabled={saving || checking || !inworldLoaded}
              loading={saving}
            >
              Remove key
            </Button>
          )}
          <Button
            onClick={saveInworldKey}
            disabled={saving || checking || !inworldLoaded || (!inworldApiKey && !hasInworldKey)}
            loading={saving}
          >
            Save key
          </Button>
        </div>

        <ReferralCard />

        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3">
          <div className="flex items-center gap-2">
            {theme === "dark" ? (
              <Moon className="h-4 w-4 text-muted-foreground" />
            ) : (
              <Sun className="h-4 w-4 text-muted-foreground" />
            )}
            <p className="text-sm font-medium">Dark mode</p>
          </div>
          <Switch checked={theme === "dark"} onCheckedChange={toggleTheme} />
        </div>

        {presets.data && presets.data.length > 0 && (
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Save className="h-4 w-4 text-muted-foreground" />
              Voice presets
            </Label>
            <div className="space-y-2">
              {presets.data.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{p.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      speed {p.speed} · expressiveness {p.expressiveness}
                      {p.strongEmotions ? " · strong emotions" : ""}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      presets.deletePreset.mutate(p.id, {
                        onSuccess: () => toast(`Preset "${p.name}" deleted`, "success"),
                        onError: (e) =>
                          toast(e instanceof Error ? e.message : "Failed to delete preset", "error"),
                      })
                    }
                    disabled={presets.deletePreset.isPending}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                    aria-label={`Delete preset ${p.name}`}
                  >
                    {presets.deletePreset.isPending &&
                    presets.deletePreset.variables === p.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}