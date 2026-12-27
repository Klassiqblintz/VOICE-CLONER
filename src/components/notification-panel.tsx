"use client";

import { useState, useEffect } from "react";
import { useGenerations } from "@/hooks/use-generations";
import { cn } from "@/lib/utils";
import { AudioLines, Clock, History } from "lucide-react";

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationPanel({ open, onClose }: NotificationPanelProps) {
  const { data: generations, isLoading } = useGenerations();

  // Derive notifications from generation records
  const notifications = (generations ?? []).map((g) => {
    const status = "completed";
    const type = g.model;
    const message = `${g.voiceTitle} — ${status}`;
    const timeAgo = new Date(g.createdAt).toLocaleString();

    return {
      id: g.id,
      title: g.voiceTitle,
      description: g.text,
      type,
      status,
      timestamp: g.createdAt,
      route: `/generations/${g.id}`,
      unread: false,
    };
  });

  const hasNotifications = notifications.length > 0;

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 backdrop-blur-lg pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
        >
          <div className="w-full max-w-md p-4">
            <div className="flex justify-between items-start">
              <button
                type="button"
                onClick={onClose}
                className="text-muted-foreground hover:text-primary"
                aria-label="Close notifications"
              >
                ×
              </button>
              <span className="text-lg font-semibold text-primary">Notifications</span>
            </div>

            <div className="mt-4">
              <div className="flex items-center gap-2">
                <AudioLines className="h-5 w-5 text-primary" />
                <span className="text-sm font-medium text-foreground">Generation activity</span>
              </div>

              <div className="mt-4 max-h-80 overflow-y-auto">
                {!hasNotifications ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Clock className="mx-auto h-8 w-8 mb-2 text-muted-foreground/50" aria-label="No notifications" />
                    <p>No generation activity yet</p>
                    <button
                      type="button"
                      onClick={() => onClose()}
                      className="mt-3 text-xs text-primary hover:text-primary/80 underline underline-offset-4"
                    >
                      Go to Generation History
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {notifications.map((n) => (
                      <li
                        key={n.id}
                        className="flex items-start gap-2 border border-border rounded-lg p-2 hover:bg-muted"
                      >
                        <div className="shrink-0 text-primary">
                          <AudioLines className="h-4 w-4" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-foreground">{n.title}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {n.description}
                          </p>
                          <p className="text-[10px] text-muted-foreground mt-1">
                            {n.status} • {new Date(n.timestamp).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            // Navigate to generation detail
                            window.location.href = n.route;
                          }}
                          aria-label={`View ${n.title}`}
                        >
                          <History className="h-4 w-4 text-primary" />
                        </button>
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  window.location.href = "/generations";
                }}
                className="flex items-center justify-center w-full px-4 py-2 bg-primary rounded-lg text-white text-sm hover:bg-primary/80"
              >
                <History className="h-4 w-4 mr-2" /> View Generation History
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
