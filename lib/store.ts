"use client";

import { addDays, addMinutes, startOfDay } from "date-fns";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { coachReply, type CoachContext } from "./coach";
import { at, dt, iso } from "./dates";
import { rollover as runRollover } from "./rollover";
import { buildSeed, DEFAULT_SETTINGS } from "./seed";
import { findSlots } from "./slots";
import type {
  CalendarEvent,
  Channel,
  CoachMessage,
  CoachThread,
  ContentPost,
  FocusSession,
  Goal,
  ID,
  Memory,
  Milestone,
  Note,
  Priority,
  Proposal,
  Season,
  Streak,
  Task,
  TaskStatus,
  UserSettings,
  Workspace,
} from "./types";

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export type BulkAction = "today" | "tomorrow" | "date" | "spread" | "someday" | "drop";

export interface Toast {
  id: string;
  message: string;
  undo?: () => void;
}

interface State {
  ready: boolean;
  onboarded: boolean;
  settings: UserSettings;
  calendarConnected: boolean;
  workspaceFilter: ID | "all";
  workspaces: Workspace[];
  season: Season;
  goals: Goal[];
  milestones: Milestone[];
  tasks: Task[];
  events: CalendarEvent[];
  focus: FocusSession[];
  notes: Note[];
  channels: Channel[];
  posts: ContentPost[];
  threads: CoachThread[];
  messages: CoachMessage[];
  memories: Memory[];
  streak: Streak;
  lastRolloverDay?: string;
  coachBannerDismissed?: boolean;
  driftDismissed?: boolean;

  // lifecycle
  hydrate: () => void;
  resetDemo: () => void;
  completeOnboarding: (p: { calendar: boolean; goalTitle: string; metric: number }) => void;
  addWorkspace: (name: string) => void;
  setWorkspaceFilter: (id: ID | "all") => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  updateTodoSettings: (patch: Partial<UserSettings["todo"]>) => void;
  setCalendarConnected: (v: boolean) => void;

  // tasks
  addTask: (t: Partial<Task> & { title: string }) => Task;
  updateTask: (id: ID, patch: Partial<Task>) => void;
  setStatus: (id: ID, status: TaskStatus) => void;
  toggleDone: (id: ID) => void;
  deleteTask: (id: ID) => void;
  decide: (id: ID, action: "today" | "tomorrow" | "someday" | "drop", date?: Date) => void;
  bulk: (ids: ID[], action: BulkAction, date?: Date) => void;
  blockTask: (taskId: ID, start: Date, durationMin?: number) => CalendarEvent | null;
  reorderTask: (id: ID, beforeId: ID | null) => void;

  // events
  addEvent: (
    e: Partial<CalendarEvent> & { title: string; start: string; end: string },
  ) => CalendarEvent;
  updateEvent: (id: ID, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: ID) => void;

  // focus
  startFocus: (p: { eventId?: ID; taskId?: ID; title: string; plannedMin: number }) => FocusSession;
  pauseFocus: (id: ID) => void;
  resumeFocus: (id: ID) => void;
  stopFocus: (id: ID, completed: boolean) => void;

  // goals
  addGoal: (g: Omit<Goal, "id" | "seasonId"> & { milestones: string[] }) => Goal;
  toggleMilestone: (id: ID) => void;
  addMilestone: (goalId: ID, title: string) => void;
  applyDriftFix: (goalId: ID) => number;

  // notes
  addNote: (n: Partial<Note> & { title: string }) => Note;
  updateNote: (id: ID, patch: Partial<Note>) => void;
  deleteNote: (id: ID) => void;
  noteTaskAction: (noteId: ID, extractedId: ID, action: "schedule" | "inbox" | "dismiss") => void;
  scheduleAllNoteTasks: (noteId: ID) => number;

  // content
  addPost: (p: Partial<ContentPost> & { channelId: ID; title: string }) => ContentPost;
  updatePost: (id: ID, patch: Partial<ContentPost>) => void;
  deletePost: (id: ID) => void;
  connectChannel: (network: Channel["network"], handle: string) => void;

  // coach
  newThread: (title?: string) => CoachThread;
  sendCoachMessage: (threadId: ID, text: string) => void;
  applyProposal: (messageId: ID) => boolean;
  undoProposal: (messageId: ID) => void;
  dismissProposal: (messageId: ID) => void;
  addMemory: (text: string) => void;
  deleteMemory: (id: ID) => void;

  // misc
  toasts: Toast[];
  toast: (message: string, undo?: () => void) => void;
  dismissToast: (id: string) => void;
  runRolloverNow: () => number;
  dismissCoachBanner: () => void;
}

function freshState() {
  const now = new Date();
  const s = buildSeed(now);
  return {
    onboarded: false,
    settings: { ...DEFAULT_SETTINGS },
    calendarConnected: true,
    workspaceFilter: "all" as const,
    workspaces: s.workspaces,
    season: s.season,
    goals: s.goals,
    milestones: s.milestones,
    tasks: s.tasks,
    events: s.events,
    focus: [] as FocusSession[],
    notes: s.notes,
    channels: s.channels,
    posts: s.posts,
    threads: s.threads,
    messages: s.messages,
    memories: s.memories,
    streak: { days: 12, lastDay: iso(addDays(startOfDay(now), -1)) },
    toasts: [] as Toast[],
  };
}

const ctxOf = (s: State): CoachContext => ({
  now: new Date(),
  events: s.events,
  tasks: s.tasks,
  goals: s.goals,
  season: s.season,
  notes: s.notes,
  memories: s.memories,
  settings: s.settings,
});

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ready: false,
      ...freshState(),

      hydrate: () => {
        set({ ready: true });
        const s = get();
        // missed rollovers catch up on load: once per day, after shutdown time
        const now = new Date();
        const dayKey = startOfDay(now).toISOString();
        const [h, m] = s.settings.shutdownTime.split(":").map(Number);
        const pastShutdown = now >= at(now, `${h}:${m}`);
        if (pastShutdown && s.lastRolloverDay !== dayKey) get().runRolloverNow();
      },
      resetDemo: () => set({ ...freshState(), ready: true, onboarded: true }),
      completeOnboarding: ({ calendar, goalTitle, metric }) => {
        set({ onboarded: true, calendarConnected: calendar });
        // the coach drafts the first week: the season-win goal plus its recurring focus blocks
        get().addGoal({
          workspaceId: "ws-ai",
          title: goalTitle || "My season win",
          color: "violet",
          metric: {
            label: "milestones done",
            current: 0,
            target: Math.max(1, metric),
            unit: "milestones",
          },
          cadence: { sessionsPerWeek: 3, hoursPerWeek: 6 },
          milestones: ["Define the first milestone", "Ship a first version", "Review and adjust"],
        });
      },
      addWorkspace: (name) =>
        set((s) => ({
          workspaces: s.workspaces.some((w) => w.name.toLowerCase() === name.toLowerCase())
            ? s.workspaces
            : [...s.workspaces, { id: uid(), name, color: "gray" as const }],
        })),
      setWorkspaceFilter: (id) => set({ workspaceFilter: id }),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      updateTodoSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, todo: { ...s.settings.todo, ...patch } } })),
      setCalendarConnected: (v) => set({ calendarConnected: v }),

      addTask: (t) => {
        const now = new Date();
        const s = get();
        const task: Task = {
          id: uid(),
          workspaceId: t.workspaceId ?? (s.workspaceFilter === "all" ? "ws-ai" : s.workspaceFilter),
          dueHasTime: false,
          priority: "none",
          status: "not_started",
          bucket: "scheduled",
          rolledCount: 0,
          needsDecision: false,
          sortOrder: Math.min(0, ...s.tasks.map((x) => x.sortOrder)) - 1,
          createdAt: iso(now),
          ...t,
        };
        set((st) => ({ tasks: [task, ...st.tasks] }));
        if (s.settings.todo.autoBlockToday && task.dueAt && task.dueHasTime)
          get().blockTask(task.id, dt(task.dueAt), task.estimateMin ?? 30);
        return task;
      },
      updateTask: (id, patch) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      setStatus: (id, status) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === id
              ? {
                  ...t,
                  status,
                  completedAt: status === "done" ? iso(new Date()) : undefined,
                  needsDecision: status === "done" ? false : t.needsDecision,
                }
              : t,
          ),
        })),
      toggleDone: (id) => {
        const t = get().tasks.find((x) => x.id === id);
        if (!t) return;
        const wasDone = t.status === "done";
        get().setStatus(id, wasDone ? "not_started" : "done");
        if (!wasDone) get().toast(`Completed “${t.title}”`, () => get().setStatus(id, t.status));
      },
      deleteTask: (id) =>
        set((s) => ({
          tasks: s.tasks.filter((t) => t.id !== id),
          events: s.events.filter((e) => e.taskId !== id),
        })),
      decide: (id, action, date) => {
        const s = get();
        const t = s.tasks.find((x) => x.id === id);
        if (!t) return;
        const prev = { ...t };
        const base = { needsDecision: false };
        if (action === "today")
          get().updateTask(id, {
            ...base,
            bucket: "scheduled",
            dueAt: iso(startOfDay(new Date())),
            dueHasTime: false,
          });
        else if (action === "tomorrow")
          get().updateTask(id, {
            ...base,
            bucket: "scheduled",
            dueAt: iso(addDays(startOfDay(new Date()), 1)),
            dueHasTime: false,
          });
        else if (action === "someday")
          get().updateTask(id, { ...base, bucket: "someday", dueAt: undefined });
        else if (action === "drop") get().deleteTask(id);
        if (date)
          get().updateTask(id, {
            ...base,
            bucket: "scheduled",
            dueAt: iso(startOfDay(date)),
            dueHasTime: false,
          });
        const label = {
          today: "Moved to today",
          tomorrow: "Moved to tomorrow",
          someday: "Moved to Someday",
          drop: "Dropped",
        }[action];
        get().toast(`${label}: ${t.title}`, () =>
          set((st) => ({
            tasks: st.tasks.some((x) => x.id === id)
              ? st.tasks.map((x) => (x.id === id ? prev : x))
              : [prev, ...st.tasks],
          })),
        );
      },
      bulk: (ids, action, date) => {
        const s = get();
        const snapshot = s.tasks.filter((t) => ids.includes(t.id));
        const today = startOfDay(new Date());
        const picks = findSlots({ events: s.events, durationMin: 30, now: new Date(), days: 7 });
        ids.forEach((id, i) => {
          if (action === "today")
            get().updateTask(id, {
              dueAt: iso(today),
              dueHasTime: false,
              bucket: "scheduled",
              needsDecision: false,
            });
          if (action === "tomorrow")
            get().updateTask(id, {
              dueAt: iso(addDays(today, 1)),
              dueHasTime: false,
              bucket: "scheduled",
              needsDecision: false,
            });
          if (action === "date" && date)
            get().updateTask(id, {
              dueAt: iso(startOfDay(date)),
              dueHasTime: false,
              bucket: "scheduled",
              needsDecision: false,
            });
          if (action === "spread")
            get().updateTask(id, {
              dueAt: iso(addDays(today, 1 + (i % 5))),
              dueHasTime: false,
              bucket: "scheduled",
              needsDecision: false,
            });
          if (action === "someday")
            get().updateTask(id, { bucket: "someday", dueAt: undefined, needsDecision: false });
        });
        if (action === "drop")
          set((st) => ({ tasks: st.tasks.filter((t) => !ids.includes(t.id)) }));
        void picks;
        get().toast(`${ids.length} task${ids.length > 1 ? "s" : ""} updated`, () =>
          set((st) => ({
            tasks: [...st.tasks.filter((t) => !ids.includes(t.id)), ...snapshot].sort(
              (a, b) => a.sortOrder - b.sortOrder,
            ),
          })),
        );
      },
      blockTask: (taskId, start, durationMin) => {
        const s = get();
        const t = s.tasks.find((x) => x.id === taskId);
        if (!t) return null;
        const dur = durationMin ?? t.estimateMin ?? 30;
        const e = get().addEvent({
          title: t.title,
          start: iso(start),
          end: iso(addMinutes(start, dur)),
          kind: "task_block",
          color: s.goals.find((g) => g.id === t.goalId)?.color ?? "blue",
          taskId,
          goalId: t.goalId,
        });
        get().updateTask(taskId, {
          timeBlockId: e.id,
          dueAt: iso(start),
          dueHasTime: true,
          needsDecision: false,
          bucket: "scheduled",
        });
        return e;
      },
      reorderTask: (id, beforeId) =>
        set((s) => {
          const list = [...s.tasks].sort((a, b) => a.sortOrder - b.sortOrder);
          const from = list.findIndex((t) => t.id === id);
          if (from < 0) return {};
          const [item] = list.splice(from, 1);
          const to = beforeId ? list.findIndex((t) => t.id === beforeId) : list.length;
          list.splice(to < 0 ? list.length : to, 0, item);
          return { tasks: list.map((t, i) => ({ ...t, sortOrder: i })) };
        }),

      addEvent: (e) => {
        const ev: CalendarEvent = {
          id: uid(),
          allDay: false,
          kind: "meeting",
          color: "blue",
          protected: false,
          focusMode: false,
          ...e,
        };
        set((s) => ({ events: [...s.events, ev] }));
        return ev;
      },
      updateEvent: (id, patch) =>
        set((s) => ({ events: s.events.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
      deleteEvent: (id) =>
        set((s) => ({
          events: s.events.filter((e) => e.id !== id),
          tasks: s.tasks.map((t) => (t.timeBlockId === id ? { ...t, timeBlockId: undefined } : t)),
        })),

      startFocus: (p) => {
        const f: FocusSession = { id: uid(), startedAt: iso(new Date()), pausedMs: 0, ...p };
        set((s) => ({ focus: [...s.focus.filter((x) => x.endedAt), f] }));
        if (p.taskId) get().setStatus(p.taskId, "in_progress");
        return f;
      },
      pauseFocus: (id) =>
        set((s) => ({
          focus: s.focus.map((f) =>
            f.id === id && !f.pausedAt ? { ...f, pausedAt: iso(new Date()) } : f,
          ),
        })),
      resumeFocus: (id) =>
        set((s) => ({
          focus: s.focus.map((f) =>
            f.id === id && f.pausedAt
              ? {
                  ...f,
                  pausedAt: undefined,
                  pausedMs: f.pausedMs + (Date.now() - dt(f.pausedAt).getTime()),
                }
              : f,
          ),
        })),
      stopFocus: (id, completed) => {
        const now = new Date();
        set((s) => {
          const f = s.focus.find((x) => x.id === id);
          const today = startOfDay(now);
          const last = s.streak.lastDay ? startOfDay(dt(s.streak.lastDay)) : null;
          let streak = s.streak;
          if (completed && (!last || last < today)) {
            const consecutive = last && +addDays(last, 1) === +today;
            streak = {
              days: consecutive || s.streak.days === 0 ? s.streak.days + 1 : 1,
              lastDay: iso(today),
            };
          }
          return {
            streak,
            focus: s.focus.map((x) =>
              x.id === id ? { ...x, endedAt: iso(now), pausedAt: undefined } : x,
            ),
            tasks:
              completed && f?.taskId
                ? s.tasks.map((t) =>
                    t.id === f.taskId
                      ? { ...t, status: "done" as const, completedAt: iso(now) }
                      : t,
                  )
                : s.tasks,
          };
        });
      },

      addGoal: ({ milestones, ...g }) => {
        const goal: Goal = { id: uid(), seasonId: get().season.id, ...g };
        const ms: Milestone[] = milestones
          .filter(Boolean)
          .map((title, i) => ({ id: uid(), goalId: goal.id, title, done: false, order: i }));
        set((s) => ({ goals: [...s.goals, goal], milestones: [...s.milestones, ...ms] }));
        // coach proposes recurring blocks at the best focus time; here we add the first week's blocks
        const per = Math.min(5, Math.max(1, g.cadence.sessionsPerWeek));
        const mins = Math.round((g.cadence.hoursPerWeek * 60) / per);
        let n = 0;
        for (let d = 0; d < 7 && n < per; d++) {
          const slot = findSlots({
            events: get().events,
            durationMin: mins,
            now: addDays(new Date(), d),
            days: 1,
            bestHours: [9, 11],
          })[0];
          if (slot && slot.start > new Date()) {
            get().addEvent({
              title: `${goal.title}`,
              start: iso(slot.start),
              end: iso(slot.end),
              kind: "task_block",
              color: goal.color,
              goalId: goal.id,
            });
            n++;
          }
        }
        return goal;
      },
      toggleMilestone: (id) =>
        set((s) => {
          const milestones = s.milestones.map((m) => (m.id === id ? { ...m, done: !m.done } : m));
          const m = milestones.find((x) => x.id === id)!;
          const goals = s.goals.map((g) =>
            g.id === m.goalId && g.metric.unit === "milestones"
              ? {
                  ...g,
                  metric: {
                    ...g.metric,
                    current: milestones.filter((x) => x.goalId === g.id && x.done).length,
                  },
                }
              : g,
          );
          return { milestones, goals };
        }),
      addMilestone: (goalId, title) =>
        set((s) => ({
          milestones: [
            ...s.milestones,
            {
              id: uid(),
              goalId,
              title,
              done: false,
              order: s.milestones.filter((m) => m.goalId === goalId).length,
            },
          ],
        })),
      applyDriftFix: (goalId) => {
        const s = get();
        const now = new Date();
        const afternoon = s.events.filter(
          (e) =>
            e.goalId === goalId &&
            !e.missed &&
            !e.allDay &&
            dt(e.start) > now &&
            dt(e.start).getHours() >= 12 &&
            e.kind === "task_block",
        );
        let moved = 0;
        for (const e of afternoon) {
          const dur = (dt(e.end).getTime() - dt(e.start).getTime()) / 60000;
          const day = startOfDay(dt(e.start));
          const slot = findSlots({
            events: s.events.filter((x) => x.id !== e.id),
            durationMin: dur,
            now: day < startOfDay(now) ? now : day,
            days: 1,
            bestHours: [9, 11],
          })[0];
          if (slot && slot.start.getHours() < 12) {
            get().updateEvent(e.id, { start: iso(slot.start), end: iso(slot.end) });
            moved++;
          }
        }
        set({ driftDismissed: true });
        get().toast(
          moved
            ? `Moved ${moved} block${moved > 1 ? "s" : ""} into your best hours`
            : "No afternoon blocks left to move",
        );
        return moved;
      },

      addNote: (n) => {
        const note: Note = {
          id: uid(),
          type: "text",
          titleByCoach: false,
          tags: [],
          status: "ready",
          createdAt: iso(new Date()),
          ...n,
        };
        set((s) => ({ notes: [note, ...s.notes] }));
        return note;
      },
      updateNote: (id, patch) =>
        set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) })),
      deleteNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),
      noteTaskAction: (noteId, extractedId, action) => {
        const s = get();
        const note = s.notes.find((n) => n.id === noteId);
        const x = note?.extractedTasks?.find((e) => e.id === extractedId);
        if (!note || !x) return;
        let taskId: ID | undefined;
        if (action === "schedule") {
          const slot = x.suggestedSlot
            ? dt(x.suggestedSlot)
            : findSlots({ events: s.events, durationMin: 30, now: new Date(), days: 7 })[0]?.start;
          const t = get().addTask({
            title: x.title,
            workspaceId: note.workspaceId,
            goalId: note.goalId,
            sourceNoteId: noteId,
            estimateMin: 30,
          });
          if (slot) get().blockTask(t.id, slot, 30);
          taskId = t.id;
        } else if (action === "inbox") {
          taskId = get().addTask({
            title: x.title,
            workspaceId: note.workspaceId,
            goalId: note.goalId,
            sourceNoteId: noteId,
            bucket: "inbox",
          }).id;
        }
        const state =
          action === "schedule" ? "scheduled" : action === "inbox" ? "inbox" : "dismissed";
        get().updateNote(noteId, {
          extractedTasks: note.extractedTasks!.map((e) =>
            e.id === extractedId ? { ...e, state, taskId } : e,
          ),
        });
      },
      scheduleAllNoteTasks: (noteId) => {
        const note = get().notes.find((n) => n.id === noteId);
        const pending = note?.extractedTasks?.filter((x) => x.state === "pending") ?? [];
        pending.forEach((x) => get().noteTaskAction(noteId, x.id, "schedule"));
        if (pending.length)
          get().toast(
            `Scheduled ${pending.length} task${pending.length > 1 ? "s" : ""} from “${note!.title}”`,
          );
        return pending.length;
      },

      addPost: (p) => {
        const post: ContentPost = { id: uid(), body: "", state: "draft", format: "text", ...p };
        set((s) => ({ posts: [...s.posts, post] }));
        return post;
      },
      updatePost: (id, patch) =>
        set((s) => ({ posts: s.posts.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      deletePost: (id) => set((s) => ({ posts: s.posts.filter((p) => p.id !== id) })),
      connectChannel: (network, handle) =>
        set((s) => ({ channels: [...s.channels, { id: uid(), network, handle, synced: true }] })),

      newThread: (title = "New conversation") => {
        const th: CoachThread = { id: uid(), title, updatedAt: iso(new Date()) };
        set((s) => ({ threads: [th, ...s.threads] }));
        return th;
      },
      sendCoachMessage: (threadId, text) => {
        const s = get();
        const now = new Date();
        const user: CoachMessage = { id: uid(), threadId, role: "user", text, createdAt: iso(now) };
        const reply = coachReply(text, ctxOf(s));
        const coach: CoachMessage = {
          id: uid(),
          threadId,
          role: "coach",
          createdAt: iso(addMinutes(now, 0)),
          ...reply,
        };
        const first = s.messages.every((m) => m.threadId !== threadId);
        set((st) => ({
          messages: [...st.messages, user, coach],
          threads: st.threads.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  updatedAt: iso(now),
                  title: first && t.title === "New conversation" ? text.slice(0, 48) : t.title,
                }
              : t,
          ),
        }));
        // Act-without-asking: a single non-protected move ≤ max minutes applies immediately, with Undo
        const p = reply.proposal;
        if (
          p &&
          s.settings.coach.actWithoutAsking &&
          p.changes.length === 1 &&
          p.changes[0].op === "move"
        ) {
          const c = p.changes[0];
          const ev = s.events.find((e) => e.id === c.eventId);
          if (ev && !ev.protected) {
            const delta = Math.abs(dt(c.after.start!).getTime() - dt(ev.start).getTime()) / 60000;
            if (delta <= s.settings.coach.maxAutoMoveMin) {
              get().applyProposal(coach.id);
              get().toast("Coach moved a block", () => get().undoProposal(coach.id));
            }
          }
        }
      },
      applyProposal: (messageId) => {
        const s = get();
        const msg = s.messages.find((m) => m.id === messageId);
        const p = msg?.proposal;
        if (!msg || !p || p.status !== "pending") return false;
        const events = [...s.events];
        const removeIds: ID[] = [];
        const restore: CalendarEvent[] = [];
        try {
          for (const c of p.changes) {
            if (c.op === "protect" && c.eventId) {
              const i = events.findIndex((e) => e.id === c.eventId);
              if (i >= 0) {
                restore.push(events[i]);
                events[i] = { ...events[i], protected: true, focusMode: true };
              }
            } else if (c.op === "move" && c.eventId) {
              const i = events.findIndex((e) => e.id === c.eventId);
              if (i < 0) throw new Error("Event no longer exists");
              restore.push(events[i]);
              events[i] = { ...events[i], ...c.after } as CalendarEvent;
            } else if (c.op === "create") {
              const ev = {
                allDay: false,
                kind: "task_block",
                color: "blue",
                protected: false,
                focusMode: false,
                ...c.after,
                id: uid(),
              } as CalendarEvent;
              removeIds.push(ev.id);
              events.push(ev);
            } else if (c.op === "delete" && c.eventId) {
              const i = events.findIndex((e) => e.id === c.eventId);
              if (i >= 0) {
                restore.push(events[i]);
                events.splice(i, 1);
              }
            }
          }
        } catch (err) {
          get().toast(`Couldn't apply: ${(err as Error).message}. Nothing changed.`);
          return false; // all-or-nothing
        }
        const applied: Proposal = {
          ...p,
          status: "applied",
          appliedAt: iso(new Date()),
          undo: { removeIds, restore },
        };
        set((st) => ({
          events,
          messages: st.messages.map((m) => (m.id === messageId ? { ...m, proposal: applied } : m)),
        }));
        // link created blocks back to tasks
        for (const c of p.changes)
          if (c.op === "create" && c.after.taskId)
            get().updateTask(c.after.taskId, {
              timeBlockId: removeIds[p.changes.filter((x) => x.op === "create").indexOf(c)],
              dueAt: c.after.start,
              dueHasTime: true,
            });
        return true;
      },
      undoProposal: (messageId) => {
        const s = get();
        const msg = s.messages.find((m) => m.id === messageId);
        const p = msg?.proposal;
        if (!p || p.status !== "applied" || !p.undo) return;
        if (p.appliedAt && Date.now() - dt(p.appliedAt).getTime() > 24 * 3600 * 1000) {
          get().toast("Undo expired after 24 hours");
          return;
        }
        const { removeIds, restore } = p.undo;
        set((st) => {
          const restoreIds = new Set(restore.map((e) => e.id));
          const events = st.events
            .filter((e) => !removeIds.includes(e.id) && !restoreIds.has(e.id))
            .concat(restore);
          return {
            events,
            tasks: st.tasks.map((t) =>
              t.timeBlockId && removeIds.includes(t.timeBlockId)
                ? { ...t, timeBlockId: undefined }
                : t,
            ),
            messages: st.messages.map((m) =>
              m.id === messageId ? { ...m, proposal: { ...p, status: "undone" as const } } : m,
            ),
          };
        });
      },
      dismissProposal: (messageId) =>
        set((s) => ({
          messages: s.messages.map((m) =>
            m.id === messageId && m.proposal
              ? { ...m, proposal: { ...m.proposal, status: "dismissed" as const } }
              : m,
          ),
        })),
      addMemory: (text) =>
        set((s) => ({
          memories: [
            { id: uid(), text, source: "user", createdAt: iso(new Date()) },
            ...s.memories,
          ],
        })),
      deleteMemory: (id) => set((s) => ({ memories: s.memories.filter((m) => m.id !== id) })),

      toasts: [],
      toast: (message, undo) => {
        const t: Toast = { id: uid(), message, undo };
        set((s) => ({ toasts: [...s.toasts, t] }));
        setTimeout(() => get().dismissToast(t.id), 4000);
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      runRolloverNow: () => {
        const s = get();
        const now = new Date();
        const r = runRollover(s.tasks, s.events, now, s.settings);
        set({ tasks: r.tasks, events: r.events, lastRolloverDay: startOfDay(now).toISOString() });
        if (r.count)
          get().toast(`${r.count} unfinished task${r.count > 1 ? "s" : ""} rolled to tomorrow`);
        return r.count;
      },
      dismissCoachBanner: () => set({ coachBannerDismissed: true }),
    }),
    {
      name: "liva-v1",
      version: 1,
      partialize: (s) => {
        const { ready: _r, toasts: _t, ...rest } = s;
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== "function"));
      },
    },
  ),
);

export type { State as LivaState };
export const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2, none: 3 };
