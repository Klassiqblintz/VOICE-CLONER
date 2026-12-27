"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "@/store/theme";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/store/toast";
import { SettingsDialog } from "@/components/settings-dialog";
import { Settings, LogOut, Sun, Moon } from "lucide-react";

export function DashboardAccountControls({
  userEmail,
}: {
  userEmail?: string;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const theme = useTheme((s) => s.theme);
  const toggleTheme = useTheme((s) => s.toggle);
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast("Signed out", "info");
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <div className="flex items-start gap-2 sm:gap-3">
        <button
          onClick={() => setSettingsOpen(true)}
          className="flex flex-col items-center gap-1.5"
          aria-label="Open settings"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:bg-muted">
            <Settings className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-medium text-muted-foreground">Settings</span>
        </button>
        <button
          onClick={toggleTheme}
          className="flex flex-col items-center gap-1.5"
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:bg-muted">
            {theme === "dark" ? (
              <Sun className="h-5 w-5" />
            ) : (
              <Moon className="h-5 w-5" />
            )}
          </span>
          <span className="text-[11px] font-medium text-muted-foreground">
            {theme === "dark" ? "Light" : "Dark"}
          </span>
        </button>
        <button
          onClick={handleSignOut}
          className="flex flex-col items-center gap-1.5"
          aria-label="Log out"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:bg-muted hover:text-destructive">
            <LogOut className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-medium text-muted-foreground">Logout</span>
        </button>
      </div>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} userEmail={userEmail} />
    </>
  );
}
