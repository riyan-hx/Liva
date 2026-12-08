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

export interface CoachMessage {
  id: ID;
  threadId: ID;
  role: "user" | "coach";
  text: string;
  toolCalls?: { label: string; kind: string }[];
  proposal?: Proposal;
  createdAt: ISO;
}

export interface Memory {
  id: ID;
  text: string;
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
  coach: { actWithoutAsking: boolean; maxAutoMoveMin: number; remember: boolean };
  notifications: { dailyDigest: boolean; shutdownReminder: boolean; focusAlerts: boolean };
}

export interface Streak {
  days: number;
  lastDay?: string;
}
