"use client";

import { addDays, addMinutes, startOfDay } from "date-fns";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { coachReply, type CoachContext } from "./coach";
import { at, dt, iso } from "./dates";
import { rollover as runRollover } from "./rollover";
import { buildSeed, DEFAULT_SETTINGS } from "./seed";
import { coachBridge, type AiReply } from "./ai/bridge";
import { hasDelete, onlyMemory } from "./ai/actions";
import {
  COACH_DEFAULTS_VERSION,
  DEFAULT_ABOUT,
  DEFAULT_MEMORIES,
  PREVIOUS_ABOUTS,
  SEED_MEMORY_KINDS,
} from "./ai/defaults";
import { googleBridge } from "./google/bridge";
import { buildStarter, isDemoId, STARTER_VERSION } from "./starter";
import { findSlots } from "./slots";
import type {
  CalendarEvent,
  Channel,
  CoachMessage,
  CoachPlan,
  CoachThread,
  ContentPost,
  FocusSession,
  Goal,
  ID,
  Memory,
  MemoryKind,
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
  /** Clears all sample content; keeps workspaces, channels, season and settings. */
  startFresh: () => void;
  /** Back to a blank, not-onboarded local state (used on sign-out / account switch). */
  resetLocal: () => void;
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
  /** Fills in the AI's answer for a pending coach message, then auto-applies if allowed. */
  resolveCoachMessage: (messageId: ID, reply: AiReply) => void;
  applyPlan: (messageId: ID) => boolean;
  undoPlan: (messageId: ID) => void;
  dismissPlan: (messageId: ID) => void;
  addMemory: (text: string, kind?: MemoryKind) => void;
  updateMemory: (id: ID, patch: Partial<Pick<Memory, "text" | "kind">>) => void;
  /** Once: removes the demo content (keeps everything you made) and adds the starter plan. */
  applyStarterPlan: () => void;
  /** Loads the Coach's built-in knowledge once (About me + memories); never overwrites edits. */
  ensureCoachDefaults: () => void;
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
      resetDemo: () =>
        set((s) => {
          const fresh = freshState();
          const google = s.events.filter((e) => e.google);
          return {
            ...fresh,
            ready: true,
            onboarded: true,
            calendarConnected: s.calendarConnected,
            events: [...fresh.events, ...google],
          };
        }),
      resetLocal: () => set({ ...freshState(), onboarded: false }),
      startFresh: () =>
        set((s) => ({
          goals: [],
          milestones: [],
          tasks: [],
          // events from Google Calendar stay: they belong to Google, not to Liva's sample data
          events: s.events.filter((e) => e.google),
          focus: [],
          notes: [],
          posts: [],
          threads: [],
          messages: [],
          memories: [],
          streak: { days: 0 },
          coachBannerDismissed: true,
          driftDismissed: true,
        })),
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
      deleteTask: (id) => {
        for (const e of get().events) if (e.taskId === id) googleBridge.onDelete(e);
        set((s) => ({
          tasks: s.tasks.filter((t) => t.id !== id),
          events: s.events.filter((e) => e.taskId !== id),
        }));
      },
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
        googleBridge.onCreate(ev);
        return ev;
      },
      updateEvent: (id, patch) =>
        set((s) => ({ events: s.events.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
      deleteEvent: (id) => {
        const gone = get().events.find((e) => e.id === id);
        if (gone) googleBridge.onDelete(gone);
        set((s) => ({
          events: s.events.filter((e) => e.id !== id),
          tasks: s.tasks.map((t) => (t.timeBlockId === id ? { ...t, timeBlockId: undefined } : t)),
        }));
      },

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
        const coach: CoachMessage = {
          id: uid(),
          threadId,
          role: "coach",
          text: "",
          pending: true,
          createdAt: iso(new Date(+now + 1)),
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
        const rules = () => coachReply(text, ctxOf(get()));
        if (!coachBridge.ask) return get().resolveCoachMessage(coach.id, rules());
        coachBridge
          .ask(threadId)
          .catch(() => null)
          .then((reply) => get().resolveCoachMessage(coach.id, reply ?? rules()));
      },
      resolveCoachMessage: (messageId, reply) => {
        set((st) => ({
          messages: st.messages.map((m) =>
            m.id === messageId ? { ...m, ...reply, pending: false } : m,
          ),
        }));
        const s = get();
        // AI plan: memory-only updates apply quietly; other changes apply with Undo when allowed;
        // anything that deletes always waits for a tap.
        const plan = reply.plan;
        if (plan?.actions.length) {
          const memoryOnly = onlyMemory(plan.actions);
          if (memoryOnly && s.settings.coach.remember) {
            if (get().applyPlan(messageId)) get().toast("Coach updated what it knows about you");
          } else if (s.settings.coach.actWithoutAsking && !hasDelete(plan.actions)) {
            if (get().applyPlan(messageId))
              get().toast(
                `Coach made ${plan.actions.length} change${plan.actions.length > 1 ? "s" : ""}`,
                () => get().undoPlan(messageId),
              );
          }
          return;
        }
        // Rule coach: a single non-protected move ≤ max minutes applies immediately, with Undo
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
              get().applyProposal(messageId);
              get().toast("Coach moved a block", () => get().undoProposal(messageId));
            }
          }
        }
      },
      applyPlan: (messageId) => {
        const s = get();
        const msg = s.messages.find((m) => m.id === messageId);
        const plan = msg?.plan;
        if (!plan || plan.status !== "pending") return false;
        const events = new Map(s.events.map((e) => [e.id, e]));
        const tasks = new Map(s.tasks.map((t) => [t.id, t]));
        const goals = new Map(s.goals.map((g) => [g.id, g]));
        const memories = new Map(s.memories.map((m) => [m.id, m]));
        const undo: NonNullable<CoachPlan["undo"]> = {
          events: {},
          tasks: {},
          goals: {},
          memories: {},
        };
        const keep = <T>(rec: Record<ID, T | null>, map: Map<ID, T>, id: ID) => {
          if (!(id in rec)) rec[id] = map.get(id) ?? null;
        };
        const created: CalendarEvent[] = [];
        const removed: CalendarEvent[] = [];
        const now = iso(new Date());
        for (const a of plan.actions) {
          switch (a.type) {
            case "event.create": {
              const ws = a.taskId ? tasks.get(a.taskId)?.workspaceId : undefined;
              const ev: CalendarEvent = {
                id: uid(),
                title: a.title,
                start: a.start,
                end: a.end,
                allDay: false,
                kind: a.kind ?? (a.taskId ? "task_block" : "focus"),
                color:
                  a.color ??
                  (ws ? (s.workspaces.find((w) => w.id === ws)?.color ?? "blue") : "violet"),
                protected: !!a.protected,
                focusMode: !!a.protected,
                taskId: a.taskId,
                workspaceId: ws,
              } as CalendarEvent;
              keep(undo.events, events, ev.id);
              events.set(ev.id, ev);
              created.push(ev);
              if (a.taskId && tasks.has(a.taskId)) {
                keep(undo.tasks, tasks, a.taskId);
                tasks.set(a.taskId, {
                  ...tasks.get(a.taskId)!,
                  timeBlockId: ev.id,
                  dueAt: ev.start,
                  dueHasTime: true,
                  bucket: "scheduled",
                });
              }
              break;
            }
            case "event.update": {
              const e = events.get(a.id);
              if (!e) break;
              keep(undo.events, events, a.id);
              const patch = Object.fromEntries(
                Object.entries({
                  title: a.title,
                  start: a.start,
                  end: a.end,
                  color: a.color,
                  protected: a.protected,
                }).filter(([, v]) => v !== undefined),
              );
              events.set(a.id, { ...e, ...patch, ...(a.protected ? { focusMode: true } : {}) });
              break;
            }
            case "event.delete": {
              const e = events.get(a.id);
              if (!e) break;
              keep(undo.events, events, a.id);
              events.delete(a.id);
              removed.push(e);
              break;
            }
            case "task.create": {
              const t: Task = {
                id: uid(),
                title: a.title,
                workspaceId: a.workspaceId ?? s.workspaces[0]?.id ?? "",
                goalId: a.goalId,
                priority: a.priority ?? "none",
                status: "not_started",
                dueAt: a.dueAt,
                dueHasTime: !!a.dueHasTime,
                estimateMin: a.estimateMin,
                bucket: a.dueAt ? "scheduled" : "inbox",
                rolledCount: 0,
                needsDecision: false,
                sortOrder: Math.min(0, ...[...tasks.values()].map((x) => x.sortOrder)) - 1,
                createdAt: now,
              };
              keep(undo.tasks, tasks, t.id);
              tasks.set(t.id, t);
              break;
            }
            case "task.update": {
              const t = tasks.get(a.id);
              if (!t) break;
              keep(undo.tasks, tasks, a.id);
              const next: Task = { ...t };
              if (a.title) next.title = a.title;
              if (a.priority) next.priority = a.priority;
              if (a.estimateMin) next.estimateMin = a.estimateMin;
              if (a.bucket) next.bucket = a.bucket;
              if (a.dueAt === null) Object.assign(next, { dueAt: undefined, dueHasTime: false });
              else if (a.dueAt)
                Object.assign(next, {
                  dueAt: a.dueAt,
                  dueHasTime: !!a.dueHasTime,
                  bucket: "scheduled",
                  needsDecision: false,
                });
              if (a.status) {
                next.status = a.status;
                next.completedAt = a.status === "done" ? now : undefined;
              }
              tasks.set(a.id, next);
              break;
            }
            case "task.delete": {
              if (!tasks.has(a.id)) break;
              keep(undo.tasks, tasks, a.id);
              tasks.delete(a.id);
              for (const e of [...events.values()])
                if (e.taskId === a.id) {
                  keep(undo.events, events, e.id);
                  events.delete(e.id);
                  removed.push(e);
                }
              break;
            }
            case "goal.progress": {
              const g = goals.get(a.id);
              if (!g) break;
              keep(undo.goals, goals, a.id);
              goals.set(a.id, { ...g, metric: { ...g.metric, current: a.current } });
              break;
            }
            case "memory.add": {
              const m: Memory = {
                id: uid(),
                text: a.text,
                kind: a.kind,
                source: "inferred",
                createdAt: now,
              };
              keep(undo.memories, memories, m.id);
              memories.set(m.id, m);
              break;
            }
            case "memory.delete": {
              if (!memories.has(a.id)) break;
              keep(undo.memories, memories, a.id);
              memories.delete(a.id);
              break;
            }
          }
        }
        const applied: CoachPlan = { ...plan, status: "applied", appliedAt: now, undo };
        set((st) => ({
          events: [...events.values()],
          tasks: [...tasks.values()],
          goals: [...goals.values()],
          memories: [...memories.values()],
          messages: st.messages.map((m) => (m.id === messageId ? { ...m, plan: applied } : m)),
        }));
        for (const e of created)
          googleBridge.onCreate(get().events.find((x) => x.id === e.id) ?? e);
        for (const e of removed) googleBridge.onDelete(e);
        return true;
      },
      undoPlan: (messageId) => {
        const s = get();
        const plan = s.messages.find((m) => m.id === messageId)?.plan;
        if (!plan || plan.status !== "applied" || !plan.undo) return;
        if (plan.appliedAt && Date.now() - dt(plan.appliedAt).getTime() > 24 * 3600 * 1000) {
          get().toast("Undo expired after 24 hours");
          return;
        }
        const restore = <T extends { id: ID }>(list: T[], prev: Record<ID, T | null>) => {
          const out = list.filter((x) => !(x.id in prev));
          for (const v of Object.values(prev)) if (v) out.push(v);
          return out;
        };
        const u = plan.undo;
        const dropped = s.events.filter((e) => e.id in u.events && !u.events[e.id]);
        const back = Object.values(u.events).filter(
          (e): e is CalendarEvent => !!e && !s.events.some((x) => x.id === e.id),
        );
        set((st) => ({
          events: restore(st.events, u.events),
          tasks: restore(st.tasks, u.tasks),
          goals: restore(st.goals, u.goals),
          memories: restore(st.memories, u.memories),
          messages: st.messages.map((m) =>
            m.id === messageId ? { ...m, plan: { ...plan, status: "undone" as const } } : m,
          ),
        }));
        for (const e of dropped) googleBridge.onDelete(e);
        for (const e of back) googleBridge.onCreate(e);
      },
      dismissPlan: (messageId) =>
        set((s) => ({
          messages: s.messages.map((m) =>
            m.id === messageId && m.plan
              ? { ...m, plan: { ...m.plan, status: "dismissed" as const } }
              : m,
          ),
        })),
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
      addMemory: (text, kind) =>
        set((s) => ({
          memories: [
            { id: uid(), text, kind, source: "user", createdAt: iso(new Date()) },
            ...s.memories,
          ],
        })),
      applyStarterPlan: () => {
        const s = get();
        if ((s.settings.starterPlan ?? 0) >= STARTER_VERSION) return;
        const before = {
          season: s.season,
          goals: s.goals,
          milestones: s.milestones,
          tasks: s.tasks,
          events: s.events,
          notes: s.notes,
          posts: s.posts,
          threads: s.threads,
          messages: s.messages,
          focus: s.focus,
          streak: s.streak,
        };
        const mine = <T extends { id: ID; title?: string }>(list: T[]) =>
          list.filter((x) => !isDemoId(x.id) && !(x.title && starterTitles.has(x.title)));
        const starter = buildStarter(new Date(), {
          channels: s.channels,
          uid,
          busy: s.events.filter((e) => e.google && !e.allDay),
        });
        const starterTitles = new Set(
          [
            ...starter.goals,
            ...starter.tasks,
            ...starter.notes,
            ...starter.milestones,
            ...starter.posts,
          ].map((x) => x.title),
        );
        const goals = mine(s.goals);
        const threads = mine(s.threads);
        set((st) => ({
          season: starter.season,
          goals: [...goals, ...starter.goals],
          milestones: [
            ...st.milestones.filter((m) => !isDemoId(m.id) && goals.some((g) => g.id === m.goalId)),
            ...starter.milestones,
          ],
          tasks: [...starter.tasks, ...mine(st.tasks)],
          // Liva's own calendar starts clean; Google events belong to Google and stay
          events: [...st.events.filter((e) => e.google), ...starter.events],
          notes: [...starter.notes, ...mine(st.notes)],
          posts: [...mine(st.posts), ...starter.posts],
          threads,
          messages: st.messages.filter(
            (m) => !isDemoId(m.id) && threads.some((t) => t.id === m.threadId),
          ),
          focus: mine(st.focus),
          streak: { days: 0 },
          settings: { ...st.settings, starterPlan: STARTER_VERSION },
        }));
        get().toast("Demo content removed — your starter plan is ready", () =>
          set((st) => ({ ...before, settings: { ...st.settings } })),
        );
      },
      ensureCoachDefaults: () => {
        const s = get();
        if ((s.settings.coachDefaults ?? 0) >= COACH_DEFAULTS_VERSION) return;
        const have = new Set(s.memories.map((m) => m.text.trim().toLowerCase()));
        const now = iso(new Date());
        const added: Memory[] = DEFAULT_MEMORIES.filter(
          // only items newer than what this account already got, so deleted ones stay deleted
          (m) => (m.v ?? 1) > (s.settings.coachDefaults ?? 0) && !have.has(m.text.toLowerCase()),
        ).map((m) => ({ id: uid(), text: m.text, kind: m.kind, source: "user", createdAt: now }));
        set((st) => ({
          memories: [
            ...st.memories.map((m) =>
              !m.kind && SEED_MEMORY_KINDS[m.id] ? { ...m, kind: SEED_MEMORY_KINDS[m.id] } : m,
            ),
            ...added,
          ],
          settings: {
            ...st.settings,
            // fill an empty About me, or upgrade one you never edited
            about:
              !st.settings.about?.trim() || PREVIOUS_ABOUTS.includes(st.settings.about)
                ? DEFAULT_ABOUT
                : st.settings.about,
            coachDefaults: COACH_DEFAULTS_VERSION,
          },
        }));
      },
      updateMemory: (id, patch) =>
        set((s) => ({ memories: s.memories.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
      deleteMemory: (id) => set((s) => ({ memories: s.memories.filter((m) => m.id !== id) })),

      toasts: [],
      toast: (message, undo) => {
        const t: Toast = { id: uid(), message, undo };
        // at most 3 on screen: a new one pushes out the oldest
        set((s) => ({ toasts: [...s.toasts, t].slice(-3) }));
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
