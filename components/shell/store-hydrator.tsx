"use client";

import { useEffect } from "react";
import { Toaster } from "./toaster";
import { useStore } from "@/lib/store";

/** Marks the persisted store as ready after mount (avoids SSR/localStorage mismatches). */
export function StoreHydrator({ children }: { children: React.ReactNode }) {
  const hydrate = useStore((s) => s.hydrate);
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
