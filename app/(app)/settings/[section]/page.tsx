"use client";

import { Suspense, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { GoogleCalendarConnect } from "@/components/calendar/google-connect";
import { COLOR_ORDER, DEFAULT_GROUPS, EVENT_COLORS } from "@/lib/colors";
import type { EventColor } from "@/lib/types";
import { notFound, useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import { setPassword, useAuth } from "@/lib/supabase/auth";
import { getSyncStatus, onSyncStatus, signOut, type SyncStatus } from "@/lib/supabase/sync";

const SECTIONS = [
  ["account", "Account"],
  ["planning", "Planning & rollover"],
  ["coach", "Coach & privacy"],
  ["integrations", "Integrations"],
  ["notifications", "Notifications"],
] as const;

function Row({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 border-b border-line py-4">
      <div className="min-w-[180px] flex-1">
        <div className="text-label font-medium">{title}</div>
        {hint && <div className="mt-0.5 text-caption text-fg-secondary">{hint}</div>}
      </div>
      {children}
    </div>
  );
}
const SYNC_LABEL: Record<SyncStatus, string> = {
  off: "Not syncing",
  syncing: "Saving…",
  synced: "All changes saved to the cloud",
  error: "Couldn't save — will retry on your next change",
};

/** Signed-in email, cloud-save status and sign-out. */
function AccountCard() {
  const auth = useAuth();
  const sync = useSyncExternalStore(onSyncStatus, getSyncStatus, () => "off" as SyncStatus);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  if (auth.status === "local")
    return (
      <Row title="Storage" hint="Cloud sync isn't configured in this build.">
        <span className="text-label text-fg-secondary">This browser only</span>
      </Row>
    );
  return (
    <Row title={auth.email ?? "Signed in"} hint={SYNC_LABEL[sync]}>
      <span
        aria-hidden
        className={cn(
          "size-2 rounded-full",
          sync === "synced" ? "bg-green" : sync === "error" ? "bg-red" : "bg-orange",
        )}
      />
      <Button
        pill
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await signOut();
          router.replace("/onboarding/signin");
        }}
      >
        {busy ? "Signing out…" : "Sign out"}
      </Button>
    </Row>
  );
}

/** A password lets the iPhone home-screen app sign in: it can't receive the email link. */
function PasswordRow() {
  const auth = useAuth((s) => s.status);
  const [pw, setPw] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  if (auth !== "signed-in") return null;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setError("Use at least 8 characters.");
    setState("saving");
    setError(null);
    const err = await setPassword(pw);
    if (err) {
      setError(err);
      setState("idle");
    } else {
      setPw("");
      setState("saved");
    }
  };
  return (
    <div className="border-b border-line py-4">
      <div className="text-label font-medium">Password</div>
      <div className="mt-0.5 text-caption text-fg-secondary">
        For the iPhone home-screen app (and any device where the email link won&apos;t open). Sign
        in there with your email and this password.
      </div>
      <form onSubmit={save} className="mt-3 flex flex-wrap gap-2">
        <input
          type="password"
          aria-label="New password"
          autoComplete="new-password"
          placeholder="New password"
          value={pw}
          onChange={(e) => {
            setPw(e.target.value);
            setState("idle");
          }}
          className="h-10 min-w-0 flex-1 rounded-xl border border-line px-3 text-label outline-none focus:border-blue"
        />
        <Button type="submit" pill disabled={state === "saving" || !pw}>
          {state === "saving" ? "Saving…" : "Set password"}
        </Button>
      </form>
      {state === "saved" && (
        <p className="mt-2 text-caption text-green" role="status">
          Password saved. Use it to sign in on the home-screen app.
        </p>
      )}
      {error && (
        <p className="mt-2 text-caption text-red" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Rename the colour groups used for events (Meetings, Deep work, …). */
function EventGroupsEditor({
  names,
  onChange,
}: {
  names?: Partial<Record<EventColor, string>>;
  onChange: (n: Partial<Record<EventColor, string>>) => void;
}) {
  return (
    <div className="border-b border-line py-4">
      <div className="text-label font-medium">Event colours</div>
      <div className="mt-0.5 text-caption text-fg-secondary">
        Each colour is a group. Pick it in an event; show or hide groups above the calendar.
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {COLOR_ORDER.map((c) => (
          <label key={c} className="flex items-center gap-2.5">
            <span
              className="size-3.5 shrink-0 rounded-full"
              style={{ background: EVENT_COLORS[c].solid }}
            />
            <input
              aria-label={`${EVENT_COLORS[c].label} group name`}
              className="h-9 min-w-0 flex-1 rounded-lg border border-line px-2.5 text-label outline-none focus:border-blue"
              placeholder={DEFAULT_GROUPS[c]}
              value={names?.[c] ?? ""}
              onChange={(e) => onChange({ ...names, [c]: e.target.value })}
            />
          </label>
        ))}
      </div>
    </div>
  );
}

const input =
  "h-10 max-w-full rounded-xl border border-line px-3 text-label outline-none focus:border-blue";

function SettingsPageInner() {
  const { section } = useParams<{ section: string }>();
  const s = useStore((x) => x.settings);
  const update = useStore((x) => x.updateSettings);
  const reset = useStore((x) => x.resetDemo);
  const startFresh = useStore((x) => x.startFresh);
  const toast = useStore((x) => x.toast);
  if (!SECTIONS.some(([k]) => k === section)) notFound();
  const todo = (p: Partial<typeof s.todo>) => update({ todo: { ...s.todo, ...p } });

  return (
    <div className="mx-auto flex max-w-[960px] flex-col gap-4 px-4 py-5 sm:px-6 md:flex-row md:gap-10 lg:px-9 lg:py-8">
      <h1 className="text-display md:hidden">Settings</h1>
      <nav
        aria-label="Settings"
        className="flex shrink-0 gap-1 overflow-x-auto max-md:-mx-4 max-md:px-4 md:block md:w-[200px]"
      >
        <h1 className="mb-4 text-display max-md:hidden">Settings</h1>
        {SECTIONS.map(([k, l]) => (
          <Link
            key={k}
            href={`/settings/${k}`}
            className={cn(
              "block rounded-xl px-3 py-2 text-label whitespace-nowrap",
              k === section ? "bg-blue-tint font-medium text-blue" : "hover:bg-canvas",
            )}
          >
            {l}
          </Link>
        ))}
      </nav>
      <section className="min-w-0 flex-1 md:pt-14">
        {section === "account" && (
          <>
            <AccountCard />
            <PasswordRow />
            <Row title="Name">
              <input
                aria-label="Name"
                className={input}
                value={s.name}
                onChange={(e) => update({ name: e.target.value })}
              />
            </Row>
            <Row title="Role">
              <input
                aria-label="Role"
                className={input}
                value={s.role}
                onChange={(e) => update({ role: e.target.value })}
              />
            </Row>
            <Row title="Time zone">
              <input
                aria-label="Time zone"
                className={input}
                value={s.timezone}
                onChange={(e) => update({ timezone: e.target.value })}
              />
            </Row>
            <Row title="Week starts on">
              <select
                aria-label="Week starts on"
                className={input}
                value={s.weekStartsOn}
                onChange={(e) => update({ weekStartsOn: +e.target.value as 0 | 1 })}
              >
                <option value={1}>Monday</option>
                <option value={0}>Sunday</option>
              </select>
            </Row>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                variant="inverse"
                pill
                onClick={() => {
                  if (
                    !window.confirm(
                      "Delete all tasks, events, goals, notes, posts and coach chats? Workspaces, channels and settings are kept. This can't be undone.",
                    )
                  )
                    return;
                  startFresh();
                  toast("Cleared — Liva is ready for your own data");
                }}
              >
                Start fresh
              </Button>
              <Button
                variant="secondary"
                pill
                onClick={() => {
                  if (!window.confirm("Replace everything with the sample data?")) return;
                  reset();
                  toast("Demo data reset");
                }}
              >
                Reset demo data
              </Button>
            </div>
            <p className="mt-2 text-caption text-fg-tertiary">
              Start fresh removes the sample content so you can use Liva for real.
            </p>
          </>
        )}
        {section === "planning" && (
          <>
            <EventGroupsEditor
              names={s.eventGroups}
              onChange={(eventGroups) => update({ eventGroups })}
            />
            <Row title="Work starts">
              <input
                aria-label="Work starts"
                type="time"
                className={input}
                value={s.workStart}
                onChange={(e) => update({ workStart: e.target.value })}
              />
            </Row>
            <Row title="Shutdown time" hint="Unfinished tasks roll over at this time.">
              <input
                aria-label="Shutdown time"
                type="time"
                className={input}
                value={s.shutdownTime}
                onChange={(e) => update({ shutdownTime: e.target.value })}
              />
            </Row>
            <Row
              title="Carry over unfinished tasks"
              hint="Otherwise they land in 'Needs a decision'."
            >
              <Switch
                label="Carry over unfinished tasks"
                checked={s.todo.carryOverUnfinished}
                onCheckedChange={(v) => todo({ carryOverUnfinished: v })}
              />
            </Row>
            <Row title="Auto-block today's tasks">
              <Switch
                label="Auto-block today's tasks"
                checked={s.todo.autoBlockToday}
                onCheckedChange={(v) => todo({ autoBlockToday: v })}
              />
            </Row>
            <Row title="Default To-Do filter">
              <select
                aria-label="Default filter"
                className={input}
                value={s.todo.defaultFilter}
                onChange={(e) =>
                  todo({ defaultFilter: e.target.value as typeof s.todo.defaultFilter })
                }
              >
                <option value="today">Today</option>
                <option value="week">This week</option>
                <option value="all">All</option>
              </select>
            </Row>
          </>
        )}
        {section === "coach" && (
          <>
            <Row title="Act without asking" hint="Single, unprotected moves up to the limit below.">
              <Switch
                label="Act without asking"
                checked={s.coach.actWithoutAsking}
                onCheckedChange={(v) => update({ coach: { ...s.coach, actWithoutAsking: v } })}
              />
            </Row>
            <Row title="Maximum auto-move (minutes)">
              <input
                aria-label="Maximum auto-move"
                type="number"
                min={5}
                max={30}
                className={cn(input, "w-24")}
                value={s.coach.maxAutoMoveMin}
                onChange={(e) =>
                  update({
                    coach: {
                      ...s.coach,
                      maxAutoMoveMin: Math.min(30, Math.max(5, +e.target.value)),
                    },
                  })
                }
              />
            </Row>
            <Row
              title="Remember things about me"
              hint="Coach memories are stored in this browser only."
            >
              <Switch
                label="Remember"
                checked={s.coach.remember}
                onCheckedChange={(v) => update({ coach: { ...s.coach, remember: v } })}
              />
            </Row>
          </>
        )}
        {section === "integrations" && (
          <>
            <div className="border-b border-line py-4">
              <GoogleCalendarConnect returnTo="/settings/integrations" />
            </div>
            <Row
              title="Voice transcription"
              hint="Needs a speech-to-text provider key — not configured."
            >
              <span className="text-caption text-fg-tertiary">Unavailable</span>
            </Row>
            <Row
              title="Coach model"
              hint="Rule-based locally. Add an Anthropic API key server-side to enable Claude."
            >
              <span className="text-caption text-fg-tertiary">Local</span>
            </Row>
          </>
        )}
        {section === "notifications" && (
          <>
            <Row title="Daily digest">
              <Switch
                label="Daily digest"
                checked={s.notifications.dailyDigest}
                onCheckedChange={(v) =>
                  update({ notifications: { ...s.notifications, dailyDigest: v } })
                }
              />
            </Row>
            <Row title="Shutdown reminder">
              <Switch
                label="Shutdown reminder"
                checked={s.notifications.shutdownReminder}
                onCheckedChange={(v) =>
                  update({ notifications: { ...s.notifications, shutdownReminder: v } })
                }
              />
            </Row>
            <Row title="Focus alerts">
              <Switch
                label="Focus alerts"
                checked={s.notifications.focusAlerts}
                onCheckedChange={(v) =>
                  update({ notifications: { ...s.notifications, focusAlerts: v } })
                }
              />
            </Row>
          </>
        )}
      </section>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense>
      <SettingsPageInner />
    </Suspense>
  );
}
