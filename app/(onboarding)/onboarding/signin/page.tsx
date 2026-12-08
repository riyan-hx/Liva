"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Logo } from "@/components/brand";
import { Card } from "@/components/shell/onboarding-card";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

export default function SignInPage() {
  const router = useRouter();
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.onboarded);
  useEffect(() => {
    if (ready && onboarded) router.replace("/today");
  }, [ready, onboarded, router]);
  // Demo auth: Auth.js + Google go here once OAuth credentials exist (see docs/SETUP.md).
  const go = () => router.push("/onboarding/connect");
  return (
    <div className="flex w-full max-w-[440px] flex-col items-center gap-5">
      <Logo />
      <Card className="text-center">
        <h1 className="mx-auto max-w-[300px] text-[26px] leading-[1.25] font-bold tracking-[-0.3px]">
          Plan your days around what matters
        </h1>
        <p className="mx-auto mt-5 max-w-[320px] text-label text-fg-secondary">
          Liva turns your goals, calendar and voice notes into a week you can actually keep.
        </p>
        <Button variant="inverse" pill className="mt-6 h-[42px] w-full" onClick={go}>
          Continue with Google
        </Button>
        <Button variant="secondary" pill className="mt-4 h-[42px] w-full" onClick={go}>
          Continue with Apple
        </Button>
        <p className="mx-auto mt-6 max-w-[300px] text-caption text-fg-tertiary">
          By continuing you agree to the Terms and Privacy Policy. Liva never trains on your data.
        </p>
        <p className="mt-3 text-caption text-fg-tertiary">
          Demo mode: your data stays in this browser.
        </p>
      </Card>
    </div>
  );
}
