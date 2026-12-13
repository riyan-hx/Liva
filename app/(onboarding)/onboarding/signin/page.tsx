"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/brand";
import { Card } from "@/components/shell/onboarding-card";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { sendMagicLink, signInWithPassword, useAuth } from "@/lib/supabase/auth";

/** An expired or reused sign-in link lands back here with the reason in the URL hash. */
function linkError(): string | null {
  const p = new URLSearchParams(window.location.hash.slice(1));
  if (!p.get("error")) return null;
  return p.get("error_code") === "otp_expired"
    ? "That sign-in link has expired or was already used. Send a new one."
    : (p.get("error_description") ?? "Sign-in failed. Send a new link.");
}

const onHashChange = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export default function SignInPage() {
  const router = useRouter();
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.onboarded);
  const auth = useAuth((s) => s.status);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // "password" is for the iPhone home-screen app, which can't receive the email link
  const [mode, setMode] = useState<"link" | "password">("link");
  const [password, setPasswordValue] = useState("");
  const [error, setErrorState] = useState<string | null>(null);
  // Read after hydration: the page is prerendered, so the URL isn't known while rendering on the server.
  const fromLink = useSyncExternalStore(onHashChange, linkError, () => null);
  const [linkDismissed, setLinkDismissed] = useState(false);
  const setError = (e: string | null) => {
    setLinkDismissed(true);
    setErrorState(e);
  };
  const shownError = error ?? (linkDismissed ? null : fromLink);

  const signedIn = auth === "signed-in" || auth === "local";
  useEffect(() => {
    if (!ready || !signedIn) return;
    if (auth === "signed-in") router.replace(onboarded ? "/today" : "/onboarding/connect");
  }, [ready, signedIn, auth, onboarded, router]);

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const addr = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(addr)) return setError("Enter a valid email address.");
    if (mode === "password" && !password) return setError("Enter your password.");
    setSending(true);
    setError(null);
    if (mode === "password") {
      // on success the session listener flips auth to signed-in and the effect above redirects
      const err = await signInWithPassword(addr, password);
      setSending(false);
      if (err) setError(err);
      return;
    }
    const err = await sendMagicLink(addr);
    setSending(false);
    if (err) setError(err);
    else setSentTo(addr);
  };

  // Waiting for the session check, or about to redirect a signed-in user.
  if (!ready || auth === "unknown" || auth === "signed-in")
    return (
      <div className="flex flex-col items-center gap-5" aria-busy="true">
        <Logo />
        <p className="text-label text-fg-secondary">Signing you in…</p>
      </div>
    );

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

        {auth === "local" ? (
          // Local-only build (no Supabase env): keep the old demo path working.
          <Button
            variant="inverse"
            pill
            className="mt-6 h-[42px] w-full"
            onClick={() => router.push(onboarded ? "/today" : "/onboarding/connect")}
          >
            Continue
          </Button>
        ) : sentTo ? (
          <div className="mt-6 rounded-2xl bg-canvas p-5 text-left" role="status">
            <p className="text-label font-medium">Check your email</p>
            <p className="mt-1.5 text-label text-fg-secondary">
              We sent a sign-in link to <span className="font-medium text-fg">{sentTo}</span>. Open
              it in this browser to continue. On the iPhone home-screen app, use your password
              instead.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button pill size="sm" onClick={() => void send()} disabled={sending}>
                {sending ? "Sending…" : "Resend link"}
              </Button>
              <Button
                pill
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSentTo(null);
                  setError(null);
                }}
              >
                Use a different email
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={send} className="mt-6 flex flex-col gap-3 text-left">
            <label className="text-caption font-medium text-fg-secondary" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="h-[42px] rounded-xl border border-line bg-surface px-3.5 text-label outline-none focus:border-blue"
            />
            {mode === "password" && (
              <>
                <label className="text-caption font-medium text-fg-secondary" htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPasswordValue(e.target.value)}
                  className="h-[42px] rounded-xl border border-line bg-surface px-3.5 text-label outline-none focus:border-blue"
                />
              </>
            )}
            <Button
              type="submit"
              variant="inverse"
              pill
              className="h-[42px] w-full"
              disabled={sending}
            >
              {mode === "password"
                ? sending
                  ? "Signing in…"
                  : "Sign in"
                : sending
                  ? "Sending link…"
                  : "Email me a sign-in link"}
            </Button>
            <button
              type="button"
              className="self-center text-caption font-medium text-blue"
              onClick={() => {
                setMode(mode === "link" ? "password" : "link");
                setError(null);
              }}
            >
              {mode === "link" ? "Sign in with password instead" : "Email me a link instead"}
            </button>
          </form>
        )}

        {shownError && (
          <p className="mt-3 text-left text-caption text-red" role="alert">
            {shownError}
          </p>
        )}
        <p className="mx-auto mt-6 max-w-[300px] text-caption text-fg-tertiary">
          No password needed. Your data is saved to your account and works on any device.
        </p>
      </Card>
    </div>
  );
}
