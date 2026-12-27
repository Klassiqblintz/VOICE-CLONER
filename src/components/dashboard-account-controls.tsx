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
      <div className="flex items-center gap-1">
        <button
          onClick={() => setSettingsOpen(true)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Open settings"
        >
          <Settings className="h-5 w-5" />
        </button>
        <button
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? (
            <Sun className="h-5 w-5" />
          ) : (
            <Moon className="h-5 w-5" />
          )}
        </button>
        <button
          onClick={handleSignOut}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground hover:text-destructive"
          aria-label="Log out"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} userEmail={userEmail} />
    </>
  );
}
