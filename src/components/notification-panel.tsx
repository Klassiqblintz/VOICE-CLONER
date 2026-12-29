"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useGenerations } from "@/hooks/use-generations";
import { AudioLines, History } from "lucide-react";

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationPanel({ open, onClose }: NotificationPanelProps) {
  const { data: generations, isLoading } = useGenerations();

  // Derive notifications from generation records
  const notifications = (generations ?? []).map((g) => {
    const status = "completed";
    const route = "/studio?tab=history";

    return {
      id: g.id,
      title: g.voiceTitle,
      description: g.text,
      status,
      timestamp: g.createdAt,
      route,
    };
  });

  const hasNotifications = notifications.length > 0;

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Lock background scroll while open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!mounted || !open) return null;

  return createPortal(
    <>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-3 pb-4 pt-16 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
          onClick={onClose}
        >
          <div
            className="flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl border border-border bg-card p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AudioLines className="h-5 w-5 text-primary" />
                <span className="text-base font-semibold text-primary">Notifications</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-lg leading-none text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Close notifications"
              >
                ×
              </button>
            </div>

            <div className="mt-3 flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {hasNotifications ? (
                  <ul className="space-y-2 pr-1">
                    {notifications.map((n) => (
                      <li
                        key={n.id}
                        className="flex items-start gap-2 rounded-lg border border-border p-2 hover:bg-muted"
                      >
                        <div className="shrink-0 text-primary">
                          <AudioLines className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{n.title}</p>
                          <p className="break-words text-[11px] text-muted-foreground line-clamp-2">
                            {n.description}
                          </p>
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            {n.status} • {new Date(n.timestamp).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-muted"
                          onClick={() => {
                            onClose();
                            window.location.href = n.route;
                          }}
                          aria-label={`View ${n.title}`}
                        >
                          <History className="h-4 w-4 text-primary" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="py-8 text-center text-muted-foreground">
                    <AudioLines className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" aria-label="No notifications" />
                    <p>No generation activity yet</p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  window.location.href = "/studio?tab=history";
                }}
                className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/80"
              >
                <History className="mr-2 h-4 w-4" /> View Generation History
              </button>
            </div>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}
