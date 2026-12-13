"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Skeleton } from "@/components/ui/controls";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/supabase/auth";
import { AppSidebar } from "./app-sidebar";
import { CommandPalette } from "./command-palette";
import { MobileTabBar, MobileTopBar } from "./mobile-nav";
import { QuickAddDialog } from "./quick-add-dialog";
import { Shortcuts } from "./shortcuts";

export function AppShell({ children }: { children: React.ReactNode }) {
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.onboarded);
  const auth = useAuth((s) => s.status);
  const router = useRouter();
  const signedOut = auth === "signed-out";
  useEffect(() => {
    if (ready && (signedOut || !onboarded)) router.replace("/onboarding/signin");
  }, [ready, onboarded, signedOut, router]);
  // All data is local and time-dependent, so render the shell only after hydration.
  if (!ready || !onboarded || signedOut || auth === "unknown") return <ShellSkeleton />;
  return (
    <div className="flex min-h-screen bg-surface text-fg">
      <AppSidebar />
      <main
        className="min-w-0 flex-1 pb-[calc(56px+env(safe-area-inset-bottom))] lg:pb-0"
        id="main"
      >
        <MobileTopBar />
        {children}
      </main>
      <MobileTabBar />
      <CommandPalette />
      <QuickAddDialog />
      <Shortcuts />
    </div>
  );
}

/** Shown until the local store has loaded: same frame as the app so nothing jumps. */
function ShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-surface" aria-busy="true" aria-label="Loading Liva">
      <aside className="hidden h-screen w-sidebar shrink-0 border-r border-line bg-canvas px-4 py-5 lg:block">
        <div className="flex items-center gap-2.5 pl-1.5">
          <Skeleton className="size-8 rounded-[9px]" />
          <Skeleton className="h-4 w-10" />
        </div>
        <Skeleton className="mt-[18px] h-[52px] rounded-xl" />
        <div className="mt-5 flex flex-col gap-1">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-9 rounded-md" />
          ))}
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 pt-7 sm:px-6 lg:px-9">
        <Skeleton className="h-[38px] w-full max-w-[305px]" />
        <Skeleton className="mt-3 h-8 w-full max-w-[310px] rounded-full" />
        <Skeleton className="mt-5 h-[401px] rounded-[20px]" />
      </main>
    </div>
  );
}
