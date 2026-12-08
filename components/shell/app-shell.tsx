"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { AppSidebar } from "./app-sidebar";
import { CommandPalette } from "./command-palette";
import { QuickAddDialog } from "./quick-add-dialog";
import { Shortcuts } from "./shortcuts";

export function AppShell({ children }: { children: React.ReactNode }) {
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.onboarded);
  const router = useRouter();
  useEffect(() => {
    if (ready && !onboarded) router.replace("/onboarding/signin");
  }, [ready, onboarded, router]);
  // All data is local and time-dependent, so render the shell only after hydration.
  if (!ready || !onboarded) return <div className="min-h-screen bg-surface" aria-busy="true" />;
  return (
    <div className="flex min-h-screen bg-surface">
      <AppSidebar />
      <main className="min-w-0 flex-1" id="main">
        {children}
      </main>
      <CommandPalette />
      <QuickAddDialog />
      <Shortcuts />
      <p className="sr-only" id="desktop-note">
        Liva is best on desktop (1280px and wider).
      </p>
    </div>
  );
}
