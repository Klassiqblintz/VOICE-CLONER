"use client";

import { useState } from "react";
import { Sidebar } from "@/components/sidebar";
import { MobileHeader } from "@/components/mobile-header";
import { BottomNav } from "@/components/bottom-nav";

interface AuthenticatedShellProps {
  userEmail?: string;
  children: React.ReactNode;
}

export function AuthenticatedShell({ userEmail, children }: AuthenticatedShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        userEmail={userEmail}
        isCollapsed={false}
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
      />
      
      <div className="flex min-h-screen flex-col md:ml-64">
        <MobileHeader userEmail={userEmail} onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="flex flex-1 flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">
          {children}
        </main>
        <BottomNav onOpenMore={() => setSidebarOpen(true)} />
      </div>
    </div>
  );
}
