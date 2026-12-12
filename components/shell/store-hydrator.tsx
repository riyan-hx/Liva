"use client";

import { useEffect } from "react";
import { Toaster } from "./toaster";
import { initCoachAI, resetCoachAI } from "@/lib/ai/client";
import { initGoogle, resetGoogle } from "@/lib/google/auth";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/supabase/auth";
import { getSupabase } from "@/lib/supabase/client";
import { startSync, stopSync } from "@/lib/supabase/sync";

/**
 * Marks the persisted store as ready after mount (avoids SSR/localStorage mismatches),
 * and keeps it in sync with Supabase while a user is signed in.
 */
export function StoreHydrator({ children }: { children: React.ReactNode }) {
  const hydrate = useStore((s) => s.hydrate);
  useEffect(() => {
    const sb = getSupabase();
    const setAuth = useAuth.getState().set;
    if (!sb) {
      hydrate();
      void initCoachAI();
      return;
    }
    let cancelled = false;
    // getSession() also finishes a sign-in link that just landed in the URL.
    // Pull remote data before marking the store ready so the UI never flashes stale local state.
    sb.auth.getSession().then(async ({ data }) => {
      const session = data.session;
      if (session) await startSync(session.user.id);
      if (cancelled) return;
      setAuth(session ? "signed-in" : "signed-out", session?.user.email);
      hydrate();
      if (session) void initGoogle();
      void initCoachAI();
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      // Supabase calls can't be awaited inside this callback, so defer the work.
      setTimeout(() => {
        if (event === "SIGNED_IN" && session) {
          void startSync(session.user.id).then(() => {
            useAuth.getState().set("signed-in", session.user.email);
            void initGoogle();
            void initCoachAI();
          });
        }
        if (event === "SIGNED_OUT") {
          resetGoogle();
          resetCoachAI();
          stopSync();
          useAuth.getState().set("signed-out");
        }
      }, 0);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [hydrate]);
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
