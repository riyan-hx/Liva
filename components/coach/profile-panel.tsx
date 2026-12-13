"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { Switch } from "@/components/ui/controls";
import { useCoachAI } from "@/lib/ai/client";
import { cn } from "@/lib/cn";
import { draftAbout, MEMORY_GROUPS } from "@/lib/ai/profile";
import { useStore } from "@/lib/store";
import type { MemoryKind } from "@/lib/types";

/** Right column of Coach: AI status, About me, what Coach knows (by kind), and autonomy. */
export function ProfilePanel({
  onGetToKnow,
  onClose,
  className,
}: {
  onGetToKnow: () => void;
  /** Shown as a Close button when the panel is opened over the chat (phones, tablets). */
  onClose?: () => void;
  className?: string;
}) {
  const settings = useStore((s) => s.settings);
  const workspaces = useStore((s) => s.workspaces);
  const goals = useStore((s) => s.goals);
  const memories = useStore((s) => s.memories);
  const update = useStore((s) => s.updateSettings);
  const addMemory = useStore((s) => s.addMemory);
  const deleteMemory = useStore((s) => s.deleteMemory);
  const ai = useCoachAI();
  const coach = settings.coach;
  const [editing, setEditing] = useState(false);

  return (
    <aside
      className={cn(
        "w-[320px] shrink-0 overflow-y-auto border-l border-line p-6 text-fg",
        className,
      )}
    >
      {onClose && (
        <div className="mb-4 flex items-center">
          <h2 className="mr-auto text-section">About you</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-line px-3 py-1.5 text-label-sm font-medium"
          >
            Close
          </button>
        </div>
      )}
      <div className="flex items-center gap-2 text-caption">
        <span
          className={`size-2 rounded-full ${ai.status === "on" ? "bg-green" : ai.status === "checking" ? "bg-orange" : "bg-gray"}`}
        />
        <span className="text-fg-secondary">
          {ai.status === "on"
            ? "AI coach on · Gemini"
            : ai.status === "checking"
              ? "Connecting…"
              : "Basic coach (AI off)"}
        </span>
      </div>
      {ai.error && <p className="mt-1 text-caption text-[#c77700]">{ai.error}</p>}

      <button
        type="button"
        onClick={onGetToKnow}
        className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-blue-tint p-3 text-left hover:brightness-[0.98]"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue text-white">
          <Icon name="sparkles" size={14} />
        </span>
        <span>
          <span className="block text-label font-medium">Get to know me</span>
          <span className="block text-caption text-fg-secondary">
            Coach asks a few questions and remembers your answers
          </span>
        </span>
      </button>

      <Sees />

      <div className="mt-7 flex items-center">
        <h2 className="mr-auto text-label font-medium">About me</h2>
        {settings.about?.trim() && (
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="text-caption font-medium text-link hover:underline"
          >
            {editing ? "Done" : "Edit"}
          </button>
        )}
      </div>
      <p className="mt-0.5 text-caption text-fg-secondary">
        Coach reads this every time. Be honest: it&apos;s only used to coach you.
      </p>
      {editing || !settings.about?.trim() ? (
        <>
          <textarea
            aria-label="About me"
            value={settings.about ?? ""}
            onChange={(e) => update({ about: e.target.value })}
            rows={14}
            autoFocus={editing}
            placeholder="Who you are, what you do, when you're at your best, what you put off…"
            className="mt-2 w-full resize-y rounded-xl border border-line bg-surface p-3 text-caption leading-relaxed outline-none focus:border-blue"
          />
          {!settings.about?.trim() && (
            <button
              type="button"
              onClick={() => update({ about: draftAbout(settings, workspaces, goals) })}
              className="mt-1 text-caption font-medium text-link hover:underline"
            >
              Start from what Liva already knows
            </button>
          )}
        </>
      ) : (
        <AboutView text={settings.about} />
      )}

      <div className="mt-7 flex items-baseline">
        <h2 className="mr-auto text-label font-medium">What Coach knows about you</h2>
        <span className="text-caption text-fg-tertiary">{memories.length}</span>
      </div>
      {MEMORY_GROUPS.map((g) => (
        <Group
          key={g.kind}
          kind={g.kind}
          title={g.title}
          hint={g.hint}
          items={memories.filter((m) => (m.kind ?? "fact") === g.kind)}
          onAdd={(t) => addMemory(t, g.kind)}
          onForget={deleteMemory}
        />
      ))}

      <h2 className="mt-8 text-label font-medium">Coach&apos;s control</h2>
      <Row
        title="Make changes without asking"
        hint="Coach edits your calendar, tasks and goals right away, with Undo for 24 h. Deleting always asks first."
        checked={coach.actWithoutAsking}
        onChange={(v) => update({ coach: { ...coach, actWithoutAsking: v } })}
      />
      <Row
        title="Learn about me"
        hint="Coach saves lasting things you tell it, like routines and struggles."
        checked={coach.remember}
        onChange={(v) => update({ coach: { ...coach, remember: v } })}
      />
      <Row
        title="Share my notes"
        hint="Include recent notes and ideas when asking Gemini."
        checked={coach.includeNotes !== false}
        onChange={(v) => update({ coach: { ...coach, includeNotes: v } })}
      />
      <p className="mt-4 text-caption text-fg-tertiary">
        Each message sends a summary of your profile, calendar, tasks and goals to Google Gemini. On
        the free tier Google may use it to improve its models.
      </p>
    </aside>
  );
}

function Group({
  kind,
  title,
  hint,
  items,
  onAdd,
  onForget,
}: {
  kind: MemoryKind;
  title: string;
  hint: string;
  items: { id: string; text: string }[];
  onAdd: (t: string) => void;
  onForget: (id: string) => void;
}) {
  const [v, setV] = useState("");
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 4);
  return (
    <section className="mt-4">
      <h3 className="flex items-center gap-1.5 text-caption font-medium text-fg-secondary">
        <span className={cn("size-1.5 rounded-full", DOT[kind])} />
        {title}
        <span className="text-fg-tertiary">· {items.length}</span>
      </h3>
      <ul className="mt-1.5 flex flex-col gap-1.5">
        {shown.map((m) => (
          <li
            key={m.id}
            className="flex items-start gap-2 rounded-xl bg-canvas px-3 py-2 text-caption"
          >
            <span className="flex-1">{m.text}</span>
            <button type="button" aria-label={`Forget: ${m.text}`} onClick={() => onForget(m.id)}>
              <Icon name="x" size={12} />
            </button>
          </li>
        ))}
      </ul>
      {items.length > 4 && (
        <button
          type="button"
          onClick={() => setAll((x) => !x)}
          className="mt-1 text-caption font-medium text-link hover:underline"
        >
          {all ? "Show less" : `Show all ${items.length}`}
        </button>
      )}
      {kind === "pattern" && !items.length && (
        <p className="mt-1 text-caption text-fg-tertiary">
          Coach adds these as it learns your week.
        </p>
      )}
      {kind !== "pattern" && (
        <input
          aria-label={`Add to ${title}`}
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && v.trim()) {
              onAdd(v.trim());
              setV("");
            }
          }}
          placeholder={`+ ${hint}`}
          className="mt-1.5 h-8 w-full rounded-lg bg-canvas px-3 text-caption outline-none placeholder:text-fg-tertiary"
        />
      )}
    </section>
  );
}

function Row({
  title,
  hint,
  checked,
  onChange,
}: {
  title: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="mt-3 flex items-start gap-3">
      <div className="flex-1">
        <div className="text-caption font-medium">{title}</div>
        <div className="text-caption text-fg-secondary">{hint}</div>
      </div>
      <Switch label={title} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

const DOT: Record<MemoryKind, string> = {
  fact: "bg-blue",
  strength: "bg-green",
  struggle: "bg-orange",
  preference: "bg-violet",
  pattern: "bg-gray",
};

/** About me as a readable page: lines ending in nothing but a word are headings, "- " are bullets. */
function AboutView({ text }: { text: string }) {
  const blocks = text.split(/\n/);
  return (
    <div className="mt-2 rounded-xl bg-canvas p-3.5 text-caption leading-relaxed">
      {blocks.map((l, i) => {
        const t = l.trim();
        if (!t) return <div key={i} className="h-2" />;
        if (t.startsWith("- "))
          return (
            <div key={i} className="flex gap-2 pl-0.5">
              <span className="mt-[7px] size-1 shrink-0 rounded-full bg-fg-tertiary" />
              <span>{t.slice(2)}</span>
            </div>
          );
        if (t.length < 28 && !/[.,:;!?]$/.test(t))
          return (
            <div key={i} className="mt-1 text-label-sm font-medium text-fg">
              {t}
            </div>
          );
        return <p key={i}>{t}</p>;
      })}
    </div>
  );
}

/** What the Coach reads with every message, at a glance. */
function Sees() {
  const events = useStore((s) => s.events);
  const tasks = useStore((s) => s.tasks);
  const goals = useStore((s) => s.goals);
  const notes = useStore((s) => s.notes);
  const posts = useStore((s) => s.posts);
  const memories = useStore((s) => s.memories);
  const shareNotes = useStore((s) => s.settings.coach.includeNotes !== false);
  const [now] = useState(() => Date.now());
  const soon = events.filter((e) => {
    const t = Date.parse(e.start);
    return t > now - 7 * 864e5 && t < now + 15 * 864e5;
  }).length;
  const items = [
    [memories.length, "things about you"],
    [soon, "calendar events"],
    [tasks.filter((t) => t.status !== "done").length, "open tasks"],
    [goals.length, "goals"],
    [posts.length, "content posts"],
    ...(shareNotes ? [[Math.min(notes.length, 8), "recent notes"]] : []),
  ] as [number, string][];
  return (
    <div className="mt-6 rounded-2xl border border-line p-3.5">
      <div className="text-caption font-medium">What Coach sees with each message</div>
      <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2">
        {items.map(([n, label]) => (
          <div key={label} className="flex items-baseline gap-1.5">
            <span className="text-label font-semibold tabular-nums">{n}</span>
            <span className="text-caption text-fg-secondary">{label}</span>
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-caption text-fg-tertiary">
        Plus your past week, what keeps slipping, focus time and finished work.
      </p>
    </div>
  );
}
