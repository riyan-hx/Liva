"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { PlanCard } from "@/components/coach/plan-card";
import { ProfilePanel } from "@/components/coach/profile-panel";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { GET_TO_KNOW_ME } from "@/lib/ai/profile";
import { quickSuggestions } from "@/lib/coach";
import { dt, format } from "@/lib/dates";
import { useStore } from "@/lib/store";
import type { CoachMessage } from "@/lib/types";

const TAG = {
  Protected: "bg-green-tint text-[#1e8e3e]",
  New: "bg-blue-tint text-blue",
  Moved: "bg-orange-tint text-[#c77700]",
} as const;

function Proposal({ m }: { m: CoachMessage }) {
  const apply = useStore((s) => s.applyProposal);
  const undo = useStore((s) => s.undoProposal);
  const dismiss = useStore((s) => s.dismissProposal);
  const toast = useStore((s) => s.toast);
  const p = m.proposal!;
  return (
    <div className="mt-3 rounded-2xl border border-line bg-surface p-4">
      <div className="text-label font-medium">{p.title}</div>
      <ul className="mt-3 flex flex-col gap-2">
        {p.changes.map((c, i) => (
          <li key={i} className="flex items-center gap-2 text-label">
            <span className={cn("rounded-full px-2 py-0.5 text-caption", TAG[c.tag])}>{c.tag}</span>
            <span className="flex-1 truncate">{c.after.title ?? "Event"}</span>
            {c.after.start && (
              <span className="text-caption text-fg-tertiary">
                {format(dt(c.after.start), "EEE h:mm a")}
              </span>
            )}
          </li>
        ))}
      </ul>
      {p.sideEffects?.map((s) => (
        <p key={s} className="mt-2 text-caption text-fg-secondary">
          · {s}
        </p>
      ))}
      <div className="mt-4 flex gap-2">
        {p.status === "pending" && (
          <>
            <Button
              variant="inverse"
              size="sm"
              pill
              onClick={() =>
                toast(apply(m.id) ? "Applied to your calendar" : "Couldn't apply — nothing changed")
              }
            >
              Apply to calendar
            </Button>
            <Button variant="ghost" size="sm" pill onClick={() => dismiss(m.id)}>
              Dismiss
            </Button>
          </>
        )}
        {p.status === "applied" && (
          <>
            <span className="self-center text-caption text-[#1e8e3e]">Applied ✓</span>
            <Button variant="ghost" size="sm" pill onClick={() => undo(m.id)}>
              Undo
            </Button>
          </>
        )}
        {p.status === "dismissed" && (
          <span className="text-caption text-fg-tertiary">Dismissed</span>
        )}
        {p.status === "undone" && <span className="text-caption text-fg-tertiary">Undone</span>}
      </div>
    </div>
  );
}

function Coach() {
  const router = useRouter();
  const params = useSearchParams();
  const threads = useStore((s) => s.threads);
  const messages = useStore((s) => s.messages);
  const settings = useStore((s) => s.settings);
  const newThread = useStore((s) => s.newThread);
  const send = useStore((s) => s.sendCoachMessage);
  const [text, setText] = useState("");
  const [panel, setPanel] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const sorted = [...threads].sort((a, b) => +dt(b.updatedAt) - +dt(a.updatedAt));
  const active = threads.find((t) => t.id === params.get("thread")) ?? sorted[0];
  const msgs = messages
    .filter((m) => m.threadId === active?.id)
    .sort((a, b) => +dt(a.createdAt) - +dt(b.createdAt));
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

  const go = (id: string) => router.replace(`/coach?thread=${id}`);
  const retry = (pendingId: string) => {
    const lastUser = [...msgs].reverse().find((x) => x.role === "user");
    useStore.setState((st) => ({
      messages: st.messages.filter((x) => x.id !== pendingId && x.id !== lastUser?.id),
    }));
    if (active && lastUser) send(active.id, lastUser.text);
  };
  const submit = (t = text) => {
    if (!t.trim()) return;
    const th = active ?? newThread(t.slice(0, 40));
    send(th.id, t.trim());
    setText("");
    if (!active) go(th.id);
  };

  return (
    // phones: fill the space between the top bar and the bottom tabs
    <div className="flex h-[calc(100dvh-118px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] lg:h-screen">
      <aside className="hidden w-[272px] shrink-0 flex-col border-r border-line lg:flex">
        <div className="flex items-center p-5">
          <h1 className="mr-auto text-[24px] font-bold">Coach</h1>
          <button
            type="button"
            aria-label="New thread"
            onClick={() => go(newThread().id)}
            className="flex size-9 items-center justify-center rounded-full bg-inverse text-white"
          >
            <Icon name="plus" size={16} />
          </button>
        </div>
        <ul className="flex-1 overflow-y-auto px-3 pb-6">
          {sorted.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => go(t.id)}
                className={cn(
                  "w-full rounded-xl px-3 py-2.5 text-left",
                  active?.id === t.id ? "bg-blue-tint" : "hover:bg-canvas",
                )}
              >
                <div className="truncate text-label font-medium">{t.title}</div>
                <div className="text-caption text-fg-tertiary">
                  {format(dt(t.updatedAt), "MMM d")}
                </div>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="relative flex min-w-0 flex-1 flex-col">
        {/* phones: pick a conversation, start one, open "About you" */}
        <div className="flex items-center gap-2 border-b border-line px-4 py-2 lg:hidden">
          <select
            aria-label="Conversation"
            value={active?.id ?? ""}
            onChange={(e) => go(e.target.value)}
            className="min-w-0 flex-1 truncate bg-transparent py-1.5 text-label font-medium outline-none"
          >
            {!active && <option value="">New conversation</option>}
            {sorted.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="New thread"
            onClick={() => go(newThread().id)}
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-inverse text-white"
          >
            <Icon name="plus" size={14} />
          </button>
          <button
            type="button"
            onClick={() => setPanel(true)}
            className="shrink-0 rounded-full border border-line bg-surface px-3 py-1.5 text-label-sm font-medium"
          >
            About you
          </button>
        </div>
        <button
          type="button"
          onClick={() => setPanel((v) => !v)}
          aria-expanded={panel}
          className="absolute top-4 right-4 z-10 hidden rounded-full border border-line bg-surface px-3 py-1.5 text-label-sm font-medium lg:block xl:hidden"
        >
          {panel ? "Close" : "About you"}
        </button>
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-10 sm:py-8">
          <div className="mx-auto flex max-w-[680px] flex-col gap-5">
            {msgs.length === 0 && (
              <p className="py-20 text-center text-label text-fg-secondary">
                Ask Coach to plan your day, protect focus time, or fix a clash.
              </p>
            )}
            {msgs.map((m) => (
              <div key={m.id} className={cn("flex", m.role === "user" && "justify-end")}>
                <div
                  className={cn(
                    "max-w-[85%]",
                    m.role === "user"
                      ? "rounded-2xl bg-blue px-4 py-2.5 text-label text-white"
                      : "text-label leading-relaxed",
                  )}
                >
                  {m.toolCalls?.map((c) => (
                    <span
                      key={c.label}
                      className="mr-1.5 mb-2 inline-block rounded-full bg-canvas px-2.5 py-1 text-caption text-fg-secondary"
                    >
                      {c.label}
                    </span>
                  ))}
                  {m.pending ? (
                    <Thinking since={m.createdAt} onRetry={() => retry(m.id)} />
                  ) : (
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  )}
                  {m.proposal && <Proposal m={m} />}
                  {m.plan && <PlanCard m={m} />}
                </div>
              </div>
            ))}
            <div ref={end} />
          </div>
        </div>
        <div className="mx-auto w-full max-w-[680px] px-4 pb-3 sm:px-10 sm:pb-6">
          <div className="mb-3 flex flex-wrap gap-2">
            {quickSuggestions.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => submit(s.prompt)}
                className="rounded-full bg-canvas px-3 py-1.5 text-label-sm hover:bg-subtle"
              >
                {s.label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="flex items-center gap-2 rounded-2xl border border-line px-4 py-2.5"
          >
            <input
              aria-label="Message Coach"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ask Coach…"
              className="flex-1 bg-transparent text-label outline-none"
            />
            <button
              type="submit"
              aria-label="Send"
              disabled={!text.trim()}
              className="flex size-8 items-center justify-center rounded-full bg-inverse text-white disabled:opacity-30"
            >
              <Icon name="chevron-right" size={14} className="-rotate-90" />
            </button>
          </form>
          <p className="mt-2 text-center text-caption text-fg-tertiary">
            {settings.coach.actWithoutAsking
              ? "Coach can change your calendar and tasks directly — every change has Undo."
              : "Coach proposes changes — nothing moves until you apply it."}
          </p>
        </div>
      </section>

      <ProfilePanel
        onClose={panel ? () => setPanel(false) : undefined}
        className={
          panel
            ? "fixed inset-0 z-40 w-full bg-surface pt-[max(env(safe-area-inset-top),24px)] pb-[calc(env(safe-area-inset-bottom)+24px)] shadow-popover sm:left-auto sm:w-[360px]"
            : "hidden xl:block"
        }
        onGetToKnow={() => {
          const th = newThread("Getting to know you");
          go(th.id);
          send(th.id, GET_TO_KNOW_ME);
        }}
      />
    </div>
  );
}

/** "Thinking…" while Gemini answers; after 90 s (or a reload mid-answer) offer to retry. */
function Thinking({ since, onRetry }: { since: string; onRetry: () => void }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, []);
  // eslint-disable-next-line react-hooks/purity -- elapsed time is the point here
  const stuck = Date.now() - dt(since).getTime() > 90_000;
  if (stuck)
    return (
      <p className="text-fg-secondary">
        No answer came back.{" "}
        <button type="button" onClick={onRetry} className="font-medium text-link hover:underline">
          Try again
        </button>
      </p>
    );
  return (
    <p className="flex items-center gap-1.5 text-fg-secondary" aria-live="polite">
      <span className="flex gap-1">
        <span className="size-1.5 animate-pulse rounded-full bg-fg-tertiary" />
        <span className="size-1.5 animate-pulse rounded-full bg-fg-tertiary [animation-delay:150ms]" />
        <span className="size-1.5 animate-pulse rounded-full bg-fg-tertiary [animation-delay:300ms]" />
      </span>
      Thinking…
    </p>
  );
}

export default function CoachPage() {
  return (
    <Suspense>
      <Coach />
    </Suspense>
  );
}
