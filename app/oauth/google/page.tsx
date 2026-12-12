"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand";
import { finishGoogleConnect } from "@/lib/google/auth";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/supabase/auth";

/** Google sends you back here after its permission screen; this finishes the connection. */
export default function GoogleReturnPage() {
  const router = useRouter();
  const ready = useStore((s) => s.ready);
  const auth = useAuth((s) => s.status);
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current || !ready || auth === "unknown") return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const run =
      auth === "signed-in"
        ? finishGoogleConnect(params)
        : Promise.reject(new Error("Sign in to Liva first, then connect Google Calendar."));
    run.then(
      (next) => {
        useStore.getState().toast("Google Calendar connected");
        router.replace(next);
      },
      (e: Error) => setError(e.message),
    );
  }, [ready, auth, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6">
      <div className="w-full max-w-[420px] rounded-[20px] border border-line bg-surface p-8 text-center shadow-card">
        <LogoMark size={40} className="mx-auto" />
        {error ? (
          <>
            <h1 className="mt-5 text-[20px] font-bold">Google Calendar isn&apos;t connected</h1>
            <p className="mt-2 text-label text-fg-secondary" role="alert">
              {error}
            </p>
            <Link
              href="/settings/integrations"
              className="mt-6 inline-flex h-10 items-center rounded-full bg-inverse px-5 text-label font-medium text-white"
            >
              Back to settings
            </Link>
          </>
        ) : (
          <>
            <h1 className="mt-5 text-[20px] font-bold">Connecting Google Calendar…</h1>
            <p className="mt-2 text-label text-fg-secondary" aria-live="polite">
              Bringing your events into Liva.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
