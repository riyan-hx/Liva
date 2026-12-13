"use client";

import { addDays, isSameDay, startOfDay, startOfWeek } from "date-fns";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { RecorderDialog } from "@/components/notes/recorder-dialog";
import { Waveform } from "@/components/notes/waveform";
import { cn } from "@/lib/cn";
import { EVENT_COLORS } from "@/lib/colors";
import { dt, format } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import type { Goal, Note } from "@/lib/types";

const FILTERS: { v: "all" | "voice" | "idea" | "meeting"; label: string; icon?: IconName }[] = [
  { v: "all", label: "All" },
  { v: "voice", label: "Voice", icon: "mic" },
  { v: "idea", label: "Ideas", icon: "idea" },
  { v: "meeting", label: "Meetings", icon: "calendar" },
];
const TYPE_LABEL: Record<Note["type"], string> = {
  voice: "Voice",
  idea: "Ideas",
  meeting: "Meetings",
  text: "Text",
};
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const chip = "flex items-center gap-1 rounded-[7px] px-2 py-1 text-[11px] font-medium";

function goalShort(g: Goal) {
  return g.title
    .replace(/^(launch|validate with|finish|ship|run)\s+/i, "")
    .replace(/^lumid\s+/i, "");
}
function useLabel(note: Note) {
  const goals = useStore((s) => s.goals);
  const g = goals.find((x) => x.id === note.goalId);
  if (g) return { label: goalShort(g), color: EVENT_COLORS[g.color].solid };
  if (note.tags[0]) return { label: note.tags[0], color: "var(--accent-green)" };
  return { label: "No goal", color: "var(--text-tertiary)" };
}

function NoteCard({
  note,
  active,
  now,
  onClick,
}: {
  note: Note;
  active: boolean;
  now: Date;
  onClick: () => void;
}) {
  const { label, color } = useLabel(note);
  const d = dt(note.createdAt);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active || undefined}
      className={cn(
        "flex w-full flex-col gap-1.5 rounded-xl p-3 text-left",
        active
          ? "border-[1.5px] border-blue bg-surface shadow-card"
          : "border-[1.5px] border-transparent hover:bg-canvas",
      )}
    >
      <span className="flex w-full items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{note.title}</span>
        <span className="shrink-0 text-[11px] text-fg-tertiary">
          {isSameDay(d, now) ? format(d, "h:mm a") : format(d, "EEE")}
        </span>
      </span>
      <span className="flex items-center gap-2 text-[11px]">
        {note.type === "text" ? (
          <>
            <Icon name="book" size={12} className="text-fg-secondary" />
            <span className="text-fg-secondary">Text note</span>
          </>
        ) : (
          <>
            <Icon name="mic" size={12} className="text-blue" />
            <Waveform />
            <span className="font-medium text-fg-secondary">{mmss(note.durationSec ?? 0)}</span>
          </>
        )}
        <span className="flex items-center gap-1 text-fg-secondary">
          <span className="size-1.5 rounded-[2px]" style={{ background: color }} />
          {label}
        </span>
      </span>
    </button>
  );
}

function usePlayer(note: Note) {
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [speed, setSpeed] = useState(1.5);
  const total = note.durationSec ?? 0;
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setPos((p) => {
        const n = p + 0.25 * speed;
        if (n >= total) {
          setPlaying(false);
          return total;
        }
        return n;
      });
    }, 250);
    return () => clearInterval(t);
  }, [playing, speed, total]);
  return {
    pos,
    el: (
      <div className="flex items-center gap-3.5 rounded-2xl bg-canvas px-3.5 py-3">
        <button
          type="button"
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => {
            if (pos >= total) setPos(0);
            setPlaying((p) => !p);
          }}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-inverse text-white"
        >
          <Icon name={playing ? "pause" : "play"} size={16} />
        </button>
        <Waveform size="lg" progress={total ? pos / total : 0} />
        <span className="text-[12px] font-medium text-fg-secondary tabular-nums">
          {mmss(pos)} / {mmss(total)}
        </span>
        <button
          type="button"
          aria-label="Playback speed"
          onClick={() => setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))}
          className="rounded-[7px] border border-line bg-surface px-2 py-1 text-[11px] font-medium text-fg-secondary"
        >
          {speed}×
        </button>
      </div>
    ),
  };
}

function Detail({ note }: { note: Note }) {
  const goals = useStore((s) => s.goals);
  const update = useStore((s) => s.updateNote);
  const del = useStore((s) => s.deleteNote);
  const act = useStore((s) => s.noteTaskAction);
  const updateTask = useStore((s) => s.updateTask);
  const scheduleAll = useStore((s) => s.scheduleAllNoteTasks);
  const toast = useStore((s) => s.toast);
  const [tagging, setTagging] = useState(false);
  const [tag, setTag] = useState("");
  const goal = goals.find((g) => g.id === note.goalId);
  const player = usePlayer(note);
  const extracted = note.extractedTasks ?? [];
  const pending = extracted.filter((t) => t.state === "pending");
  const transcript = note.transcript ?? [];
  const activeIdx = transcript.findLastIndex((l) => l.startSec <= player.pos);
  const created = dt(note.createdAt);

  const tomorrow = (xid: string) => {
    act(note.id, xid, "inbox");
    const x = useStore
      .getState()
      .notes.find((n) => n.id === note.id)
      ?.extractedTasks?.find((e) => e.id === xid);
    if (x?.taskId)
      updateTask(x.taskId, {
        dueAt: addDays(startOfDay(new Date()), 1).toISOString(),
        dueHasTime: false,
      });
    toast("Added for tomorrow");
  };

  return (
    <article className="flex flex-col gap-6 px-4 py-5 sm:px-8 sm:py-8 lg:px-14 lg:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-1.5 truncate text-[12px] whitespace-pre text-fg-tertiary">
          <Icon name="folder" size={14} />
          {`Notes  /  ${TYPE_LABEL[note.type]}${goal ? `  /  ${goalShort(goal)}` : ""}`}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(
                `${note.title}\n\n${(note.summary ?? []).map((s) => `• ${s}`).join("\n")}`,
              );
              toast("Note copied to clipboard");
            }}
            className="rounded-full border border-line bg-surface px-3.5 py-[7px] text-[13px] leading-[1.4] font-medium"
          >
            Share
          </button>
          <button
            type="button"
            aria-label="Delete note"
            title="Delete note"
            onClick={() => {
              del(note.id);
              toast("Note deleted");
            }}
            className="text-fg-secondary hover:text-fg"
          >
            <Icon name="more" size={18} />
          </button>
        </div>
      </div>

      <header className="flex flex-col gap-2">
        <div className="flex gap-2">
          {note.titleByCoach && (
            <span className={cn(chip, "bg-purple-tint text-purple")}>
              <Icon name="sparkles" size={12} /> Title by coach
            </span>
          )}
          <span className={cn(chip, "bg-[#fff8d9]")}>
            <Icon
              name={
                note.type === "text"
                  ? "book"
                  : note.type === "meeting"
                    ? "calendar"
                    : note.type === "voice"
                      ? "mic"
                      : "idea"
              }
              size={12}
            />
            {note.type === "idea"
              ? "Idea"
              : note.type === "meeting"
                ? "Meeting"
                : note.type === "voice"
                  ? "Voice"
                  : "Text"}
          </span>
        </div>
        <input
          aria-label="Note title"
          value={note.title}
          onChange={(e) => update(note.id, { title: e.target.value, titleByCoach: false })}
          className="w-full bg-transparent text-[34px] leading-[1.12] font-bold tracking-[-0.85px] outline-none"
        />
        <p className="text-[12px] text-fg-secondary">
          {format(created, "EEEE, MMM d · h:mm a")}
          {note.recordedOn && ` · recorded on ${note.recordedOn === "iphone" ? "iPhone" : "web"}`}
          {note.durationSec ? ` · ${mmss(note.durationSec)}` : ""}
        </p>
      </header>

      {note.type !== "text" && player.el}

      <div className="flex flex-col items-start gap-6 xl:flex-row">
        <section aria-label="Transcript" className="flex min-w-0 flex-1 flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold">
              {note.type === "text" ? "Note" : "Transcript"}
            </h2>
            {transcript.length > 0 && (
              <span className="text-[11px] text-fg-tertiary">Edited · auto-punctuated</span>
            )}
          </div>
          {note.type === "text" || transcript.length === 0 ? (
            <textarea
              aria-label="Note body"
              value={note.body ?? ""}
              onChange={(e) => update(note.id, { body: e.target.value })}
              placeholder={
                note.type === "text" ? "Write something…" : "No transcript yet — add notes here."
              }
              className="min-h-40 w-full resize-y rounded-xl bg-canvas p-3 text-[15px] leading-[1.6] outline-none"
            />
          ) : (
            transcript.map((l, i) => (
              <p
                key={l.startSec + l.text}
                className={cn(
                  "flex gap-3 text-[15px] leading-[1.6]",
                  i === activeIdx && player.pos > 0 && "rounded-[10px] bg-[#f2f7ff] px-2.5 py-2",
                )}
              >
                <span
                  className={cn(
                    "shrink-0 pt-1 text-[11px] leading-normal font-medium",
                    i === activeIdx && player.pos > 0 ? "text-blue" : "text-fg-tertiary",
                  )}
                >
                  {mmss(l.startSec)}
                </span>
                <span className="min-w-0 flex-1">{l.text}</span>
              </p>
            ))
          )}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-medium text-fg-tertiary">Linked</span>
            {goal && (
              <span
                className={cn(chip, "bg-purple-tint text-purple")}
                style={{
                  background: EVENT_COLORS[goal.color].tint,
                  color: EVENT_COLORS[goal.color].solid,
                }}
              >
                <Icon name="target" size={12} /> {goal.title}
              </span>
            )}
            {note.tags.map((t) => (
              <button
                key={t}
                type="button"
                title="Remove tag"
                onClick={() => update(note.id, { tags: note.tags.filter((x) => x !== t) })}
                className={cn(chip, "bg-canvas text-fg-secondary")}
              >
                {t}
              </button>
            ))}
            {tagging ? (
              <input
                autoFocus
                aria-label="New tag"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                onBlur={() => setTagging(false)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && tag.trim()) {
                    update(note.id, { tags: [...new Set([...note.tags, tag.trim()])] });
                    setTag("");
                    setTagging(false);
                  }
                  if (e.key === "Escape") setTagging(false);
                }}
                className="h-6 w-24 rounded-[7px] border border-blue px-2 text-[11px] outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => setTagging(true)}
                className={cn(chip, "border border-line bg-surface")}
              >
                <Icon name="plus" size={12} /> Add tag
              </button>
            )}
          </div>
        </section>

        {((note.summary?.length ?? 0) > 0 || extracted.length > 0) && (
          <aside
            aria-label="Coach summary"
            className="flex w-full shrink-0 flex-col gap-3.5 rounded-[18px] border border-line bg-surface px-5 py-5 shadow-card sm:px-6 sm:py-[22px] xl:w-[360px]"
          >
            <div className="flex items-center gap-2">
              <span className="flex size-[26px] items-center justify-center rounded-lg bg-purple-tint text-purple">
                <Icon name="sparkles" size={14} />
              </span>
              <h2 className="text-[15px] font-bold">Summary</h2>
            </div>
            {note.summary?.map((s) => (
              <p key={s} className="flex gap-2 text-[13px] leading-[1.5]">
                <span className="mt-[7px] size-[5px] shrink-0 rounded-full bg-purple" />
                {s}
              </p>
            ))}
            {extracted.length > 0 && (
              <>
                <hr className="border-line" />
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold">Tasks found · {extracted.length}</span>
                  {pending.length > 0 && (
                    <button
                      type="button"
                      className="text-[12px] font-medium text-blue"
                      onClick={() => {
                        pending.forEach((x) => act(note.id, x.id, "inbox"));
                        toast(`Added ${pending.length} to Inbox`);
                      }}
                    >
                      Add all
                    </button>
                  )}
                </div>
                {extracted.map((x) => {
                  const done = x.state === "scheduled" || x.state === "inbox";
                  return (
                    <div key={x.id} className="flex flex-col gap-1.5 rounded-xl bg-canvas p-2.5">
                      <div className="flex items-center gap-2">
                        {done ? (
                          <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-purple text-white">
                            <Icon name="check" size={10} strokeWidth={2.5} />
                          </span>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Dismiss ${x.title}`}
                            title="Dismiss"
                            onClick={() => act(note.id, x.id, "dismiss")}
                            className="size-4 shrink-0 rounded-full border-[1.5px] border-purple"
                          />
                        )}
                        <span
                          className={cn(
                            "min-w-0 flex-1 text-[13px] font-medium",
                            x.state === "dismissed" && "text-fg-tertiary line-through",
                          )}
                        >
                          {x.title}
                        </span>
                      </div>
                      {x.state === "pending" ? (
                        <div className="flex gap-1.5 pl-6">
                          <button
                            type="button"
                            className={cn(chip, "bg-purple-tint text-purple")}
                            onClick={() => act(note.id, x.id, "schedule")}
                          >
                            <Icon name="calendar" size={12} />
                            {x.suggestedSlot
                              ? format(dt(x.suggestedSlot), "EEE h:mm a")
                              : "Find a slot"}
                          </button>
                          <button
                            type="button"
                            className={cn(chip, "border border-line bg-surface")}
                            onClick={() => tomorrow(x.id)}
                          >
                            <Icon name="moon" size={12} /> Tomorrow
                          </button>
                          <button
                            type="button"
                            className={cn(chip, "border border-line bg-surface")}
                            onClick={() => act(note.id, x.id, "inbox")}
                          >
                            <Icon name="task" size={12} /> Inbox
                          </button>
                        </div>
                      ) : (
                        <span className="pl-6 text-[11px] text-fg-secondary">
                          {x.state === "scheduled"
                            ? "Scheduled"
                            : x.state === "inbox"
                              ? "Added to Inbox"
                              : "Dismissed"}
                        </span>
                      )}
                    </div>
                  );
                })}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!pending.length}
                    onClick={() => toast(`Scheduled ${scheduleAll(note.id)} tasks`)}
                    className="flex-1 rounded-full bg-inverse px-3.5 py-[7px] text-[13px] leading-[1.4] font-medium text-white disabled:opacity-40"
                  >
                    Schedule all
                  </button>
                  <button
                    type="button"
                    disabled={!pending.length}
                    onClick={() => {
                      pending.forEach((x) => act(note.id, x.id, "dismiss"));
                      toast("Kept as a note");
                    }}
                    className="flex-1 rounded-full border border-line bg-surface px-3.5 py-[7px] text-[13px] leading-[1.4] font-medium disabled:opacity-40"
                  >
                    Keep as note
                  </button>
                </div>
              </>
            )}
          </aside>
        )}
      </div>
    </article>
  );
}

function Notes() {
  const params = useSearchParams();
  const now = useNow(60000);
  const notes = useStore((s) => s.notes);
  const addNote = useStore((s) => s.addNote);
  const toast = useStore((s) => s.toast);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["v"]>("all");
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<string | null>(params.get("id"));
  const [recording, setRecording] = useState(params.get("record") === "1");

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.altKey && e.code === "Space" && !recording) {
        e.preventDefault();
        setRecording(true);
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [recording]);

  const list = useMemo(
    () =>
      [...notes]
        .filter(
          (n) =>
            filter === "all" ||
            n.type === filter ||
            (filter === "voice" && n.type !== "text" && n.durationSec),
        )
        .filter(
          (n) =>
            !q ||
            [n.title, n.body ?? "", ...(n.transcript ?? []).map((t) => t.text)]
              .join(" ")
              .toLowerCase()
              .includes(q.toLowerCase()),
        )
        .sort((a, b) => +dt(b.createdAt) - +dt(a.createdAt)),
    [notes, filter, q],
  );
  const groups = useMemo(() => {
    const ws = startOfWeek(now, { weekStartsOn: 1 });
    const out: [string, Note[]][] = [
      ["TODAY", []],
      ["THIS WEEK", []],
      ["EARLIER", []],
    ];
    for (const n of list) {
      const d = dt(n.createdAt);
      out[isSameDay(d, now) ? 0 : d >= ws ? 1 : 2][1].push(n);
    }
    return out.filter(([, ns]) => ns.length);
  }, [list, now]);
  const current = notes.find((n) => n.id === pick) ?? list[0];

  const saved = ({
    durationSec,
    transcript,
  }: {
    durationSec: number;
    transcript: { startSec: number; text: string }[];
  }) => {
    const first = transcript[0]?.text;
    const n = addNote({
      title: first ? first.split(/\s+/).slice(0, 7).join(" ") : "New voice note",
      titleByCoach: !!first,
      type: "voice",
      durationSec,
      recordedOn: "web",
      status: "ready",
      transcript,
    });
    setPick(n.id);
    setRecording(false);
    toast("Voice note saved");
  };

  return (
    <div className="flex lg:h-screen">
      {/* phones: the list, or the open note with a way back; wide screens: both side by side */}
      <aside
        className={cn(
          "flex w-full shrink-0 flex-col gap-3 bg-surface px-4 py-5 sm:px-6 lg:w-[340px] lg:overflow-y-auto lg:border-r lg:border-line lg:px-5 lg:py-7",
          pick && "max-lg:hidden",
        )}
      >
        <div className="flex items-center justify-between">
          <h1 className="text-[26px] font-bold">Notes</h1>
          <button
            type="button"
            aria-label="New text note"
            onClick={() => setPick(addNote({ title: "Untitled note", type: "text", body: "" }).id)}
          >
            <Icon name="plus" size={20} />
          </button>
        </div>
        <label className="flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 py-2">
          <Icon name="search" size={14} className="text-fg-tertiary" />
          <input
            aria-label="Search notes"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search notes & transcripts"
            className="w-full bg-transparent text-[13px] outline-none placeholder:text-fg-tertiary"
          />
        </label>
        <button
          type="button"
          onClick={() => setRecording(true)}
          className="flex items-center gap-3 rounded-2xl bg-inverse p-3.5 text-left"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-blue text-white shadow-[0_4px_14px_rgba(0,122,255,0.36)]">
            <Icon name="mic" size={20} />
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="text-[14px] font-medium text-white">Capture a voice idea</span>
            <span className="text-[11px] text-fg-tertiary">
              Auto-transcribed &amp; sorted · ⌥ Space
            </span>
          </span>
        </button>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.v}
              type="button"
              aria-pressed={filter === f.v}
              onClick={() => setFilter(f.v)}
              className={cn(
                "flex items-center gap-1 rounded-[7px] px-2 py-1 text-[11px] font-medium",
                filter === f.v ? "bg-inverse text-white" : "border border-line bg-surface",
              )}
            >
              {f.icon && filter !== f.v && <Icon name={f.icon} size={12} />}
              {f.label}
              {f.v === "all" && ` · ${notes.length}`}
            </button>
          ))}
        </div>
        {groups.length === 0 && (
          <p className="py-10 text-center text-[13px] text-fg-secondary">No notes match.</p>
        )}
        {groups.map(([label, ns]) => (
          <section key={label} className="flex flex-col gap-1">
            <h2 className="pb-1 text-[11px] font-medium text-fg-tertiary">{label}</h2>
            {ns.map((n) => (
              <NoteCard
                key={n.id}
                note={n}
                now={now}
                active={current?.id === n.id}
                onClick={() => setPick(n.id)}
              />
            ))}
          </section>
        ))}
      </aside>
      <section
        className={cn("min-w-0 flex-1 bg-surface lg:overflow-y-auto", !pick && "max-lg:hidden")}
      >
        <button
          type="button"
          onClick={() => setPick(null)}
          className="flex items-center gap-1 px-4 pt-4 text-[14px] font-medium text-link sm:px-8 lg:hidden"
        >
          <Icon name="chevron-left" size={16} /> All notes
        </button>
        {current ? (
          <Detail key={current.id} note={current} />
        ) : (
          <p className="py-24 text-center text-[14px] text-fg-secondary">
            Capture a thought to get started.
          </p>
        )}
      </section>
      {recording && <RecorderDialog open onCancel={() => setRecording(false)} onSave={saved} />}
    </div>
  );
}

export default function NotesPage() {
  return (
    <Suspense>
      <Notes />
    </Suspense>
  );
}
