"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/supabase/auth";

/** Sends signed-out visitors back to sign-in. No-op in local-only builds. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const status = useAuth((s) => s.status);
  const router = useRouter();
  useEffect(() => {
    if (status === "signed-out") router.replace("/onboarding/signin");
  }, [status, router]);
  if (status === "unknown" || status === "signed-out") return null;
  return <>{children}</>;
}
