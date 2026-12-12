/** Domain model — mirrors docs/DEV-HANDOFF.md §5. Dates are ISO strings so state serialises cleanly. */
export type ID = string;
export type ISO = string;

export type EventColor = "gray" | "violet" | "blue" | "green" | "red" | "orange";
export type Priority = "high" | "medium" | "low" | "none";
export type TaskStatus = "not_started" | "in_progress" | "review" | "blocked" | "done";

export interface Workspace {
  id: ID;
  name: string;
  color: EventColor;
  avatar?: "lumid-ai" | "lumid-studio";
}

export interface Season {
  id: ID;
  name: string;
  startDate: ISO;
  endDate: ISO;
}

export interface Goal {
  id: ID;
  seasonId: ID;
  workspaceId: ID;
  title: string;
  color: EventColor;
  metric: { label: string; current: number; target: number; unit?: string };
  cadence: { sessionsPerWeek: number; hoursPerWeek: number };
}

export interface Milestone {
  id: ID;
  goalId: ID;
  title: string;
  done: boolean;
  dueDate?: ISO;
  order: number;
}

export interface Task {
  id: ID;
  workspaceId: ID;
  goalId?: ID;
  projectLabel?: string;
  title: string;
  notes?: string;
  dueAt?: ISO;
  dueHasTime: boolean;
  priority: Priority;
  status: TaskStatus;
  estimateMin?: number;
  bucket: "scheduled" | "inbox" | "someday";
  rolledCount: number;
  lastRolledAt?: ISO;
  needsDecision: boolean;
  timeBlockId?: ID;
  sourceNoteId?: ID;
  completedAt?: ISO;
  sortOrder: number;
  createdAt: ISO;
}

export type EventKind = "meeting" | "focus" | "task_block" | "personal";

/** Set on events that live in Google Calendar (Google is their source of truth). */
export interface GoogleRef {
  calendarId: string;
  /** "" while Liva is still creating it in Google */
  eventId: string;
  etag?: string;
  calendarName?: string;
  /** someone else's event or a calendar you can only view */
  readOnly?: boolean;
  pending?: boolean;
}

export interface CalendarEvent {
  id: ID;
  title: string;
  start: ISO;
  end: ISO;
  allDay: boolean;
  kind: EventKind;
  color: EventColor;
  goalId?: ID;
  taskId?: ID;
  protected: boolean;
  focusMode: boolean;
  missed?: boolean;
  alertMinBefore?: number;
  attendees?: { name: string; initials: string; color: EventColor }[];
  joinUrl?: string;
  suggestedBy?: "coach";
  note?: string;
  google?: GoogleRef;
}

export interface FocusSession {
  id: ID;
  eventId?: ID;
  taskId?: ID;
  title: string;
  startedAt: ISO;
  endedAt?: ISO;
  pausedMs: number;
  pausedAt?: ISO;
  plannedMin: number;
}

export interface ExtractedTask {
  id: ID;
  title: string;
  suggestedSlot?: ISO;
  state: "pending" | "scheduled" | "inbox" | "dismissed";
  taskId?: ID;
}

export interface Note {
  id: ID;
  workspaceId?: ID;
  goalId?: ID;
  type: "voice" | "text" | "meeting" | "idea";
  title: string;
  titleByCoach: boolean;
  body?: string;
  durationSec?: number;
  recordedOn?: "web" | "iphone";
  transcript?: { startSec: number; text: string }[];
  summary?: string[];
  extractedTasks?: ExtractedTask[];
  tags: string[];
  status: "ready" | "transcribing" | "failed";
  createdAt: ISO;
}

export interface Channel {
  id: ID;
  network: "linkedin" | "x" | "instagram";
  handle: string;
  workspaceId?: ID;
  synced: boolean;
}

export interface ContentPost {
  id: ID;
  channelId: ID;
  title: string;
  body: string;
  state: "idea" | "draft" | "scheduled" | "published";
  scheduledAt?: ISO;
  sourceNoteId?: ID;
  format: "text" | "image" | "video" | "carousel" | "thread";
}

export interface CoachThread {
  id: ID;
  title: string;
  workspaceId?: ID;
  updatedAt: ISO;
}

export interface ProposalChange {
  op: "create" | "move" | "protect" | "delete";
  eventId?: ID;
  before?: Partial<CalendarEvent>;
  after: Partial<CalendarEvent>;
  tag: "Protected" | "New" | "Moved";
}

export interface Proposal {
  id: ID;
  title: string;
  changes: ProposalChange[];
  sideEffects?: string[];
  status: "pending" | "applied" | "dismissed" | "undone";
  appliedAt?: ISO;
  /** Snapshot taken on apply so Undo restores the exact previous state (24 h). */
  undo?: { removeIds: ID[]; restore: CalendarEvent[] };
}

/** One change the AI coach wants to make, already checked against your data. */
export type CoachAction =
  | {
      type: "event.create";
      title: string;
      start: ISO;
      end: ISO;
      color?: EventColor;
      kind?: EventKind;
      taskId?: ID;
      protected?: boolean;
    }
  | {
      type: "event.update";
      id: ID;
      title?: string;
      start?: ISO;
      end?: ISO;
      color?: EventColor;
      protected?: boolean;
    }
  | { type: "event.delete"; id: ID }
  | {
      type: "task.create";
      title: string;
      dueAt?: ISO;
      dueHasTime?: boolean;
      priority?: Priority;
      estimateMin?: number;
      workspaceId?: ID;
      goalId?: ID;
    }
  | {
      type: "task.update";
      id: ID;
      title?: string;
      dueAt?: ISO | null;
      dueHasTime?: boolean;
      priority?: Priority;
      estimateMin?: number;
      status?: TaskStatus;
      bucket?: Task["bucket"];
    }
  | { type: "task.delete"; id: ID }
  | { type: "goal.progress"; id: ID; current: number }
  | { type: "memory.add"; text: string; kind: MemoryKind }
  | { type: "memory.delete"; id: ID };

/** A set of AI changes applied together, with an exact per-item undo. */
export interface CoachPlan {
  title?: string;
  actions: CoachAction[];
  /** One line per action, for the review card. */
  labels: string[];
  status: "pending" | "applied" | "dismissed" | "undone";
  appliedAt?: ISO;
  /** Previous version of every touched item (null = it didn't exist). */
  undo?: {
    events: Record<ID, CalendarEvent | null>;
    tasks: Record<ID, Task | null>;
    goals: Record<ID, Goal | null>;
    memories: Record<ID, Memory | null>;
  };
}

export interface CoachMessage {
  id: ID;
  threadId: ID;
  role: "user" | "coach";
  text: string;
  toolCalls?: { label: string; kind: string }[];
  proposal?: Proposal;
  /** Changes from the AI coach (tasks, events, goals, memory). */
  plan?: CoachPlan;
  /** Waiting for the AI coach to answer. */
  pending?: boolean;
  createdAt: ISO;
}

/** One thing the Coach knows about you. `kind` groups it in the Coach's profile panel. */
export type MemoryKind = "fact" | "strength" | "struggle" | "preference" | "pattern";

export interface Memory {
  id: ID;
  text: string;
  kind?: MemoryKind;
  source: "inferred" | "user";
  createdAt: ISO;
}

export interface UserSettings {
  name: string;
  role: string;
  timezone: string;
  weekStartsOn: 1 | 0;
  shutdownTime: string;
  workStart: string;
  todo: {
    groupBy: "due" | "workspace" | "priority";
    sortBy: "due" | "priority" | "manual";
    defaultFilter: "today" | "week" | "all";
    show: { date: boolean; priority: boolean; status: boolean; completed: boolean };
    carryOverUnfinished: boolean;
    autoBlockToday: boolean;
  };
  coach: {
    actWithoutAsking: boolean;
    maxAutoMoveMin: number;
    remember: boolean;
    /** Send recent notes to the AI coach (default on). */
    includeNotes?: boolean;
  };
  /** Free text the coach reads: role, routines, preferences. */
  about?: string;
  /** Which version of the Coach's built-in knowledge has been loaded (see lib/ai/defaults). */
  coachDefaults?: number;
  /** Which starter plan has replaced the demo content (see lib/starter). */
  starterPlan?: number;
  notifications: { dailyDigest: boolean; shutdownReminder: boolean; focusAlerts: boolean };
  /** Your names for the event colours, e.g. blue = "Meetings" (missing → defaults). */
  eventGroups?: Partial<Record<EventColor, string>>;
}

export interface Streak {
  days: number;
  lastDay?: string;
}
