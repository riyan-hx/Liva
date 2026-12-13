"use client";

import { addDays, startOfWeek } from "date-fns";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { dt, format, isSameDay } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import type { Channel, ContentPost } from "@/lib/types";

const NET: Record<Channel["network"], string> = {
  linkedin: "LinkedIn",
  x: "X",
  instagram: "Instagram",
};
const STATE_STYLE: Record<ContentPost["state"], string> = {
  idea: "bg-purple-tint text-purple",
  draft: "bg-orange-tint text-[#c77700]",
  scheduled: "bg-blue-tint text-blue",
  published: "bg-green-tint text-[#1e8e3e]",
};
const REWRITES: [string, (s: string) => string][] = [
  [
    "Shorter",
    (s) =>
      s
        .split(/(?<=[.!?])\s+/)
        .slice(0, 2)
        .join(" "),
  ],
  ["Punchier", (s) => s.replace(/\b(very|really|just|quite)\s+/gi, "").replace(/\.$/, "!")],
  ["Add hook", (s) => `Here's what nobody tells you:\n\n${s}`],
];
const BEST: Record<Channel["network"], string> = {
  linkedin: "Tue–Thu, 8:30 AM",
  x: "Weekdays, 12:15 PM",
  instagram: "Sat, 10:00 AM",
};

export default function ContentPage() {
  const now = useNow(60000);
  const channels = useStore((s) => s.channels);
  const posts = useStore((s) => s.posts);
  const addPost = useStore((s) => s.addPost);
  const updatePost = useStore((s) => s.updatePost);
  const deletePost = useStore((s) => s.deletePost);
  const connect = useStore((s) => s.connectChannel);
  const toast = useStore((s) => s.toast);
  const [mode, setMode] = useState<"week" | "list">("week");
  const [sel, setSel] = useState<string | null>(null);
  const post = posts.find((p) => p.id === sel);
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(now, { weekStartsOn: 1 }), i)),
    [now],
  );
  const channel = channels.find((c) => c.id === post?.channelId);
  const ideas = posts.filter((p) => p.state === "idea");

  const newPost = (channelId?: string, day?: Date) => {
    const ch = channelId ?? channels[0]?.id;
    if (!ch) return toast("Connect a channel first");
    const when = day ? new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9) : undefined;
    setSel(
      addPost({
        channelId: ch,
        title: "Untitled post",
        body: "",
        state: when ? "scheduled" : "draft",
        scheduledAt: when?.toISOString(),
        format: "text",
      }).id,
    );
  };

  return (
    <div className="flex min-h-screen">
      <div className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-9 lg:py-8">
        <header className="flex flex-wrap items-center gap-3">
          <h1 className="mr-auto text-display">Content</h1>
          <div className="flex rounded-xl bg-canvas p-0.5">
            {(["week", "list"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={cn(
                  "h-8 rounded-lg px-3 text-label capitalize",
                  mode === m && "bg-surface shadow-sm",
                )}
              >
                {m}
              </button>
            ))}
          </div>
          <Button variant="inverse" pill className="h-10 px-4" onClick={() => newPost()}>
            <Icon name="plus" size={14} /> New post
          </Button>
        </header>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:flex">
          {channels.map((c) => (
            <div key={c.id} className="min-w-0 flex-1 rounded-2xl border border-line p-4">
              <div className="text-label font-medium">{NET[c.network]}</div>
              <div className="truncate text-caption text-fg-tertiary">
                {c.handle} · {c.synced ? "synced" : "not synced"}
              </div>
              <div className="mt-2 text-caption text-fg-secondary">
                {posts.filter((p) => p.channelId === c.id && p.state === "scheduled").length}{" "}
                scheduled
              </div>
            </div>
          ))}
          {(["linkedin", "x", "instagram"] as const)
            .filter((n) => !channels.some((c) => c.network === n))
            .map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => connect(n, "@you")}
                className="flex-1 rounded-2xl border border-dashed border-line p-4 text-left text-label text-blue"
              >
                + Connect {NET[n]}
              </button>
            ))}
        </div>

        {mode === "week" ? (
          <div className="mt-6 overflow-x-auto rounded-2xl border border-line">
            <div className="grid min-w-[640px] grid-cols-[120px_repeat(7,1fr)] bg-canvas text-caption text-fg-secondary">
              <div className="p-3" />
              {days.map((d) => (
                <div
                  key={+d}
                  className={cn("p-3 text-center", isSameDay(d, now) && "font-semibold text-blue")}
                >
                  {format(d, "EEE d")}
                </div>
              ))}
            </div>
            {channels.map((c) => (
              <div
                key={c.id}
                className="grid min-w-[640px] grid-cols-[120px_repeat(7,1fr)] border-t border-line"
              >
                <div className="p-3 text-label">{NET[c.network]}</div>
                {days.map((d) => {
                  const cell = posts.filter(
                    (p) => p.channelId === c.id && p.scheduledAt && isSameDay(dt(p.scheduledAt), d),
                  );
                  return (
                    <div key={+d} className="group min-h-[72px] border-l border-line p-1.5">
                      {cell.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSel(p.id)}
                          className={cn(
                            "mb-1 w-full truncate rounded-lg px-2 py-1 text-left text-caption",
                            STATE_STYLE[p.state],
                          )}
                        >
                          {p.title}
                        </button>
                      ))}
                      <button
                        type="button"
                        aria-label={`Add ${NET[c.network]} post on ${format(d, "EEE")}`}
                        onClick={() => newPost(c.id, d)}
                        className="hidden w-full rounded-lg py-1 text-caption text-fg-tertiary group-hover:block hover:bg-canvas"
                      >
                        +
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <ul className="mt-6 divide-y divide-line rounded-2xl border border-line">
            {posts.length === 0 && (
              <li className="p-8 text-center text-label text-fg-secondary">No posts yet.</li>
            )}
            {posts.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSel(p.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas"
                >
                  <span className="flex-1 truncate text-label">{p.title}</span>
                  <span className="text-caption text-fg-tertiary">
                    {p.scheduledAt ? format(dt(p.scheduledAt), "MMM d, h:mm a") : "Unscheduled"}
                  </span>
                  <span
                    className={cn("rounded-full px-2.5 py-1 text-caption", STATE_STYLE[p.state])}
                  >
                    {p.state}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <section className="mt-8">
          <h2 className="text-section">Content ideas</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {ideas.length === 0 && (
              <p className="text-label text-fg-secondary">
                Ideas from your voice notes will show up here.
              </p>
            )}
            {ideas.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSel(p.id)}
                className="rounded-full bg-purple-tint px-3.5 py-2 text-label text-purple"
              >
                {p.title}
              </button>
            ))}
          </div>
        </section>
      </div>

      {post && channel && (
        <aside
          aria-label="Post"
          className="shrink-0 border-line bg-surface p-5 max-lg:fixed max-lg:inset-0 max-lg:z-40 max-lg:overflow-y-auto max-lg:pt-[max(env(safe-area-inset-top),20px)] max-lg:pb-[calc(env(safe-area-inset-bottom)+20px)] sm:p-6 lg:w-[360px] lg:border-l"
        >
          <div className="flex items-center">
            <h2 className="mr-auto text-section">{NET[channel.network]} post</h2>
            <button type="button" aria-label="Close" onClick={() => setSel(null)}>
              <Icon name="x" size={16} />
            </button>
          </div>
          <input
            aria-label="Post title"
            value={post.title}
            onChange={(e) => updatePost(post.id, { title: e.target.value })}
            className="mt-4 h-10 w-full rounded-xl border border-line px-3 text-label outline-none focus:border-blue"
          />
          <textarea
            aria-label="Post body"
            value={post.body}
            onChange={(e) => updatePost(post.id, { body: e.target.value })}
            placeholder="Write your post…"
            className="mt-3 h-48 w-full resize-none rounded-xl border border-line p-3 text-label outline-none focus:border-blue"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {REWRITES.map(([l, fn]) => (
              <button
                key={l}
                type="button"
                disabled={!post.body}
                onClick={() => updatePost(post.id, { body: fn(post.body) })}
                className="rounded-full bg-purple-tint px-3 py-1.5 text-caption text-purple disabled:opacity-40"
              >
                {l}
              </button>
            ))}
          </div>
          <p className="mt-4 text-caption text-fg-secondary">
            Best time to post: <span className="font-medium text-fg">{BEST[channel.network]}</span>
          </p>
          <label className="mt-3 block text-caption text-fg-secondary">
            Scheduled for
            <input
              type="datetime-local"
              value={post.scheduledAt ? format(dt(post.scheduledAt), "yyyy-MM-dd'T'HH:mm") : ""}
              onChange={(e) =>
                updatePost(post.id, {
                  scheduledAt: e.target.value ? new Date(e.target.value).toISOString() : undefined,
                  state: e.target.value ? "scheduled" : "draft",
                })
              }
              className="mt-1 h-10 w-full rounded-xl border border-line px-3 text-label"
            />
          </label>
          <div className="mt-5 flex gap-2">
            <Button
              variant="inverse"
              pill
              onClick={() => {
                updatePost(post.id, { state: post.scheduledAt ? "scheduled" : "draft" });
                toast("Saved");
              }}
            >
              Save
            </Button>
            <Button
              variant="ghost"
              pill
              onClick={() => {
                deletePost(post.id);
                setSel(null);
                toast("Post deleted");
              }}
            >
              Delete
            </Button>
          </div>
          <p className="mt-4 text-caption text-fg-tertiary">
            Publishing to networks isn&apos;t connected in this build — posts are planned, not sent.
          </p>
        </aside>
      )}
    </div>
  );
}
