# Liva — Developer Handoff

Read with [PRD.md](PRD.md). The PRD says **what** and **why**; this doc says **how**.

**Figma:** https://www.figma.com/design/SUkKMRov3hS88LhrXJeyTN/Lumid-Liva

---

## 1. Figma file map

### Page `Screens`

| Frame                                            | Node ID  | Notes                                      |
| ------------------------------------------------ | -------- | ------------------------------------------ |
| 01 — Home / Today                                | `1:303`  | Source of truth for layout and styling     |
| To-Do — interaction states                       | `1:973`  | Quick add, To-Do settings, Add to calendar |
| 01b — Today / Unfinished (sub-view)              | `1:4501` | Route `/today/unfinished`                  |
| 01c — Home / Today · Empty state                 | `5:3390` | New user or clear day                      |
| 01d — Command palette (⌘K)                       | `5:4328` | Overlay on any screen                      |
| 02 — Planner / Week                              | `1:1601` | Includes event popover and reschedule menu |
| 04 — Goals / Season                              | `1:2446` |                                            |
| 05 — Notes & Voice ideas                         | `1:2861` |                                            |
| 12 — Content Calendar                            | `1:3428` |                                            |
| 07 — AI Coach                                    | `1:3241` |                                            |
| 00a — Onboarding · Sign in                       | `6:2158` | Route `/signin`                            |
| 00b — Onboarding · Connect calendar & workspaces | `6:2172` | `/onboarding/connect`                      |
| 00c — Onboarding · Season goal                   | `6:2214` | `/onboarding/goal`                         |
| 00d — Onboarding · Your week, drafted            | `7:2182` | Modal over Planner, then `/today`          |
| 03 — Focus mode                                  | `7:2964` | `/focus/:eventId` (full screen)            |
| 05b — Notes · Recording                          | `7:2995` | Modal over Notes                           |
| 04b — Goals · Add goal                           | `8:2661` | Modal over Goals                           |
| 08 — Settings                                    | `8:2884` | `/settings/:section`                       |

**Prototype:** the Screens page is fully clickable (Present ▶). Every sidebar nav item, the gear (→ Settings) and the search icon (→ ⌘K) are wired, and so are the key buttons. Flow starting points: **1 · Onboarding**, **2 · Daily use (Today)**, **3 · Empty day**.

### Page `User Flows`

Diagrams of the navigation map and 8 flows (Onboarding, Plan & run the day, Rollover, Voice → tasks, Goals, Content, Ask Coach, Settings). Each step is tagged Screen / Overlay / System / Decision / Outcome and references the frame ID above. The same flows are written out in [PRD §6](PRD.md#6-user-flows).

### Page `Components` (local)

| Component set     | Node ID  | Variants / properties                                                        |
| ----------------- | -------- | ---------------------------------------------------------------------------- |
| App Sidebar       | `4:3105` | `Active` = Today · Planner · Goals · Notes · Content · Coach                 |
| Task Row          | `5:2552` | `State` = Default · Hover · Selected · Completed; text props `Title`, `Meta` |
| Checkbox          | `5:2318` | `State` = Unchecked · Hover · Checked                                        |
| Toggle            | `5:2323` | `State` = On · Off                                                           |
| Priority Chip     | `5:2336` | `Level` = High · Medium · Low · None                                         |
| Status Chip       | `5:2362` | `Status` = Not started · In progress · Review · Blocked · Done               |
| Due Chip          | `5:2385` | `Type` = Overdue · Today · Upcoming · None (label overridable)               |
| Segment           | `5:2390` | `State` = Selected · Default; text prop `Label`                              |
| Segmented Control | `5:2412` | `Selected` = Today · This week · All                                         |

**Linked library (read-only, used as-is):** `Button` (Primary / Secondary / Ghost / Inverse × Small / Medium), `Nav Item` (Active / Default), `Calendar Event` (Gray / Violet / Blue / Green / Red / Orange), `Status Pill` (AI / On track / Adjust), `Avatar` (Teal / Violet / Orange / Pink), `Company Avatar` (LUMID AI / LUMID Studio), `Logo`, and `icon/*` (≈35 icons, 16 px grid, 1.5 px stroke).

Use Figma Dev Mode on any node for exact spacing. All local components are bound to the variables below.

---

## 2. Recommended stack

| Layer           | Choice                                                                                        | Why                                                                |
| --------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| App             | **Next.js (App Router) + React + TypeScript**                                                 | Routes map 1:1 to nav                                              |
| Styling         | **Tailwind CSS** with the CSS variables below as theme                                        | Tokens already carry `var(--…)` code syntax in Figma               |
| UI primitives   | Radix UI (Popover, Dialog, DropdownMenu, Switch, Checkbox, Tabs)                              | Accessible popovers and menus that match the designs               |
| Command palette | `cmdk`                                                                                        | ⌘K frame `01d`                                                     |
| Drag and drop   | `@dnd-kit/core`                                                                               | Task → calendar, Inbox → grid, reorder rows, Unfinished → day rail |
| Calendar grid   | Custom (CSS grid, 1 row = 15 min)                                                             | The Apple-Calendar look needs full control; FullCalendar fights it |
| Server state    | TanStack Query + optimistic updates                                                           |                                                                    |
| Client state    | Zustand (UI: selection, popovers, quick-add draft)                                            |                                                                    |
| Backend         | Next.js route handlers or a separate Node/Fastify service; **Postgres + Prisma**              |                                                                    |
| Jobs            | BullMQ / Inngest                                                                              | Nightly rollover, calendar sync, transcription, coach runs         |
| AI              | Claude API (`claude-sonnet-5-5` for chat/tools, `claude-haiku-5-5` for parsing and summaries) | Tool use for calendar and task actions                             |
| Speech-to-text  | Any streaming STT with timestamps                                                             | Transcript segments need start times                               |
| Auth            | Google OAuth (also grants Calendar scope)                                                     |                                                                    |

---

## 3. Design tokens

All values exist as Figma variables (`Liva / Color`, `Liva / Size`) with WEB code syntax. Paste this into `globals.css`:

```css
:root {
  /* Surfaces */
  --color-bg-canvas: #f5f5f7; /* app background, sidebar, hover rows */
  --color-bg-surface: #ffffff; /* cards, popovers */
  --color-bg-subtle: #f1f1f1;
  --color-bg-muted: #e9e9ee; /* segmented-control track, low chips */
  --color-bg-inverse: #1d1d1f; /* streak card, dark buttons, bulk bar */

  /* Text */
  --color-text-primary: #1d1d1f;
  --color-text-secondary: #6e6e73;
  --color-text-tertiary: #8e8e93;
  --color-text-inverse: #ffffff;
  --color-text-link: #007aff;

  /* Borders */
  --color-border-default: #e5e5ea;
  --color-border-strong: #d1d1d6;
  --color-border-focus: #007aff;
  --color-checkbox-border: #c7c7cc;

  /* Accents (solid / soft background) */
  --color-accent-blue: #007aff;
  --color-accent-blue-soft: #e5f0ff;
  --color-accent-red: #ff3b30;
  --color-accent-red-soft: #ffe6e4;
  --color-accent-orange: #ff9500;
  --color-accent-orange-soft: #fff1de;
  --color-accent-green: #34c759;
  --color-accent-green-soft: #e4f7e9;
  --color-accent-purple: #af52de;
  --color-accent-purple-soft: #f6eafc;
  --color-accent-gray: #8e8e93;
  --color-accent-gray-soft: #e5e5ea;
  --color-icon-default: #6e6e73;

  /* Spacing */
  --space-2: 2px;
  --space-4: 4px;
  --space-6: 6px;
  --space-8: 8px;
  --space-12: 12px;
  --space-16: 16px;
  --space-20: 20px;
  --space-24: 24px;
  --space-32: 32px;

  /* Radius */
  --radius-xs: 4px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
  --radius-full: 999px;

  /* Elevation */
  --shadow-popover: 0 8px 24px rgba(0, 0, 0, 0.12), 0 1px 3px rgba(0, 0, 0, 0.06);
}
```

**Colour semantics (keep these consistent):**

- Blue = primary action, Today, In progress, selection.
- Red = overdue, High priority, rolled 3× or more, destructive.
- Orange = Medium priority, Blocked, warnings, streak.
- Green = done, on track, toggles on.
- Purple = AI / Coach, Review, goal-linked focus blocks.
- Event colours come from the goal or calendar the event is linked to.

### Typography

Font: **Helvetica Now Display** (needs a commercial web licence; fallback `Inter, -apple-system, system-ui, sans-serif`).

| Text style (Figma) | Size / weight                 | Line height | Use                                     |
| ------------------ | ----------------------------- | ----------- | --------------------------------------- |
| Display/Greeting   | 34 / Medium, −0.5 px          | 115%        | "Good morning, Riyan."                  |
| Heading/H1         | 28 / Bold, −0.4 px            | 120%        | Screen titles ("Unfinished", "Content") |
| Heading/H2         | 22 / Bold                     | 125%        | "January 2026"                          |
| Heading/Section    | 16 / Bold                     | 135%        | Card titles                             |
| Body/Default       | 14 / Medium                   | 140%        | Task titles, list items                 |
| Body/Regular       | 14 / Regular                  | 145%        | Transcript, chat                        |
| Label/Default      | 13 / Medium                   | 135%        | Buttons, nav                            |
| Label/Small        | 12 / Medium                   | 135%        | Chips, meta                             |
| Caption/Default    | 11 / Regular                  | 135%        | Timestamps, hints                       |
| Caption/Eyebrow    | 11 / Bold, +0.4 px, UPPERCASE | 130%        | "TODAY", "THIS WEEK", "MILESTONES"      |

### Layout

- Design canvas **1728 px** wide. Sidebar **248 px**, fixed, full height, `--color-bg-canvas`.
- Main content is white (`--color-bg-surface`) or canvas depending on screen; cards are white with a 1 px `--color-border-default` border and 12–16 px radius.
- Right rails: Today 420 px; Planner inspector 300 px; Coach context 296 px; Notes list 340 px; Coach threads 272 px.
- Breakpoints: ≥1600 full layout; 1280–1599 right rails collapse to 320 px; below 1280, unsupported in v1 (show the "best on desktop" notice).

---

## 4. Component spec → code

| Figma             | React component    | Props                                                                                     |
| ----------------- | ------------------ | ----------------------------------------------------------------------------------------- |
| App Sidebar       | `<AppSidebar />`   | `active: 'today'\|'planner'\|'goals'\|'notes'\|'content'\|'coach'` (derived from route)   |
| Nav Item          | `<NavItem />`      | `icon`, `label`, `active`                                                                 |
| Task Row          | `<TaskRow />`      | `task`, `selected`, `onToggle`, `onOpenStatus`, `onAddToCalendar`, `draggable`            |
| Checkbox          | `<TaskCheckbox />` | `checked`, `color?` (goal colour in Planner)                                              |
| Priority Chip     | `<PriorityChip />` | `level: 'high'\|'medium'\|'low'\|'none'`                                                  |
| Status Chip       | `<StatusChip />`   | `status`, opens a dropdown                                                                |
| Due Chip          | `<DueChip />`      | `due: Date \| null`, derives Overdue/Today/Upcoming/None                                  |
| Segmented Control | `<Segmented />`    | `options`, `value`, `onChange`                                                            |
| Toggle            | `<Switch />`       | Radix Switch, 36×22                                                                       |
| Button            | `<Button />`       | `variant: 'primary'\|'secondary'\|'ghost'\|'inverse'`, `size: 'sm'\|'md'`                 |
| Calendar Event    | `<EventBlock />`   | `color`, `title`, `start`, `end`, `state: 'default'\|'selected'\|'suggested'\|'dragging'` |
| Status Pill       | `<StatusPill />`   | `'ai'\|'on-track'\|'adjust'\|'off-track'`                                                 |

**Task Row layout (930 px):** `[handle 8][check 18][title+meta flex][Due 150][Priority 118][Status 128][actions 68]`, gap 12, padding 7/8, radius 10, height 52.

- Hover: row bg `--color-bg-canvas`, drag handle visible, actions full opacity.
- Selected: bg `--color-accent-blue-soft` + 1 px `--color-border-focus`.
- Completed: checkbox filled; title strikethrough, tertiary colour; Status → Done.

**Due chip rules** (`now` in the user's TZ):

- `due < startOfToday` → **Overdue · N day(s)** (red, clock icon)
- `isToday(due)` → **Today · h:mm A** (blue); show the time only if set
- otherwise → **EEE, MMM d** (neutral)
- `null` → **Add date** (dashed)

---

## 5. Data model

```ts
type ID = string;

interface Workspace {
  id: ID;
  name: string;
  avatar: string;
  color: string;
} // LUMID AI, LUMID Studio, College, Personal

interface Season {
  id: ID;
  name: string;
  startDate: Date;
  endDate: Date;
} // 12 weeks

interface Goal {
  id: ID;
  seasonId: ID;
  workspaceId: ID;
  title: string;
  color: EventColor;
  metric: { label: string; current: number; target: number; unit?: string }; // "5 of 12 episodes"
  cadence: { sessionsPerWeek: number; hoursPerWeek: number };
  status: "on_track" | "adjust" | "off_track"; // computed weekly
}
interface Milestone {
  id: ID;
  goalId: ID;
  title: string;
  done: boolean;
  dueDate?: Date;
  order: number;
}

interface Task {
  id: ID;
  workspaceId: ID;
  goalId?: ID;
  projectLabel?: string; // meta "Retainers · 30m"
  title: string;
  notes?: string;
  dueAt?: Date;
  dueHasTime: boolean;
  priority: "high" | "medium" | "low" | "none";
  status: "not_started" | "in_progress" | "review" | "blocked" | "done";
  estimateMin?: number;
  bucket: "scheduled" | "inbox" | "someday";
  rolledCount: number;
  lastRolledAt?: Date;
  timeBlockId?: ID; // set when "Block on calendar"
  sourceNoteId?: ID; // created from a voice note
  completedAt?: Date;
  sortOrder: number;
  createdAt: Date;
}

type EventColor = "gray" | "violet" | "blue" | "green" | "red" | "orange";
interface CalendarEvent {
  id: ID;
  calendarId: ID;
  externalId?: string; // Google id
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  kind: "meeting" | "focus" | "task_block" | "personal";
  color: EventColor;
  goalId?: ID;
  taskId?: ID;
  protected: boolean;
  focusMode: boolean;
  alertMinBefore?: number;
  attendees?: { name: string; avatar?: string }[];
  joinUrl?: string;
  suggestedBy?: "coach"; // dashed "Suggested" block until accepted
}

interface FocusSession {
  id: ID;
  eventId?: ID;
  taskId?: ID;
  startedAt: Date;
  endedAt?: Date;
  pausedMs: number;
}

interface Note {
  id: ID;
  workspaceId?: ID;
  goalId?: ID;
  type: "voice" | "text" | "meeting" | "idea";
  title: string;
  titleByCoach: boolean;
  body?: string;
  audioUrl?: string;
  durationSec?: number;
  recordedOn?: "web" | "iphone";
  transcript?: { startSec: number; text: string }[];
  summary?: string[];
  extractedTasks?: ExtractedTask[];
  tags: string[];
  createdAt: Date;
}
interface ExtractedTask {
  title: string;
  suggestedSlot?: Date;
  state: "pending" | "scheduled" | "inbox" | "dismissed";
  taskId?: ID;
}

interface Channel {
  id: ID;
  network: "linkedin" | "x" | "instagram";
  handle: string;
  workspaceId?: ID;
  synced: boolean;
}
interface ContentPost {
  id: ID;
  channelId: ID;
  title: string;
  body: string;
  mediaUrls: string[];
  state: "idea" | "draft" | "scheduled" | "published";
  scheduledAt?: Date;
  sourceNoteId?: ID;
  format: "text" | "image" | "video" | "carousel" | "thread";
}

interface CoachThread {
  id: ID;
  title: string;
  workspaceId?: ID;
  updatedAt: Date;
}
interface CoachMessage {
  id: ID;
  threadId: ID;
  role: "user" | "coach";
  text: string;
  toolCalls?: { label: string; kind: string }[]; // "Checked 2 calendars"
  proposal?: Proposal;
}
interface Proposal {
  id: ID;
  title: string; // "Thursday, Jan 15 · proposed"
  changes: {
    op: "create" | "move" | "protect" | "delete";
    eventId?: ID;
    before?: Partial<CalendarEvent>;
    after: Partial<CalendarEvent>;
    tag: "Protected" | "New" | "Moved";
  }[];
  sideEffects?: string[]; // "Emails the client for you"
  status: "pending" | "applied" | "dismissed" | "undone";
  appliedAt?: Date;
}
interface Memory {
  id: ID;
  text: string;
  source: "inferred" | "user";
  createdAt: Date;
}

interface UserSettings {
  timezone: string;
  weekStartsOn: 1 | 0;
  shutdownTime: string; // "21:00"
  todo: {
    groupBy: "due" | "workspace" | "priority";
    sortBy: string;
    defaultFilter: "today" | "week" | "all";
    show: { date: boolean; priority: boolean; status: boolean; completed: boolean };
    carryOverUnfinished: boolean;
    autoBlockToday: boolean;
  };
  coach: { actWithoutAsking: boolean; maxAutoMoveMin: 30 };
}
```

---

## 6. Core logic

### 6.1 Quick-add parser (client-side, < 50 ms)

Tokenise while typing; highlight recognised tokens in blue (see frame `1:975`).

| Pattern                                                                             | Result                   |
| ----------------------------------------------------------------------------------- | ------------------------ |
| `today`, `tonight`, `tomorrow`, `tmr`, weekday names, `next week`, `jan 15`, `15/1` | `dueAt` date             |
| `3pm`, `15:00`, `at 3`, `noon`                                                      | time → `dueHasTime=true` |
| `!high` / `!h`, `!med`, `!low`, or a bare `high` / `urgent` at the end              | priority                 |
| `30m`, `1h`, `1.5h`                                                                 | `estimateMin`            |
| `#studio`, `#lumid-ai`                                                              | workspace                |
| `@evo`                                                                              | goal                     |

Unparsed text becomes the title. Use `chrono-node` for dates, then custom regexes for the rest. If **Block on calendar** is on and there is a time, create a `task_block` event of `estimateMin` (default 30).

### 6.2 Free-slot finder (Add to calendar, Inbox, Unfinished rail)

```
input: durationMin, searchDays = [today, tomorrow, …7]
busy = events(kind != personal-allDay) ∪ protected focus blocks
work window = 08:00 → shutdownTime (user setting)
for each day: gaps = window − busy (merge overlaps, add 10 min buffer after meetings)
candidates = gaps where length ≥ durationMin, start ≥ now + 15 min
rank: (1) before shutdown, (2) user's best-focus hours from Memory (e.g. 9–11 AM) for deep work,
      (3) earliest; return top 3 + label ("Best fit · before shutdown", "After shutdown", "Start of day")
```

Day capacity (Unfinished rail): `free = window − busy`; bar colour green ≥ 2 h, orange 1–2 h, red < 1 h.

### 6.3 Nightly rollover (job at the user's `shutdownTime`, default 21:00)

```
for task where status != done and dueAt < endOfToday and bucket = scheduled:
    if settings.carryOverUnfinished: task.dueAt = startOfTomorrow (keep time if set)
    task.rolledCount += 1; task.lastRolledAt = now
    unlink past time block (keep the event as history, mark missed)
emit notification "N unfinished tasks roll to tomorrow" (shown in Planner inspector before 9 PM)
```

"Needs a decision" groups by `lastRolledAt` age: yesterday / earlier this week / older than 7 days. Highlight `rolledCount ≥ 3` in red, and the coach banner suggests split or drop.

### 6.4 Goal status (weekly job + on change)

```
expected = target × (daysIn / seasonDays)
ratio = current / expected
status = ratio ≥ 0.9 → on_track | ≥ 0.7 → adjust | else off_track
plansKept% = completed scheduled blocks / scheduled blocks (season to date)
```

Drift detection: if a goal's blocks were moved or missed ≥ 2× on the same weekday/time band within 3 weeks, raise the coach banner with a proposal that moves those blocks into the user's best hours.

### 6.5 Coach (tool-using agent)

Tools exposed to the model (server-side, user-scoped):
`list_events(range)`, `list_tasks(filter)`, `list_goals()`, `search_notes(q)`, `read_email_thread(id)`, `find_free_slots(duration, range)`, `propose_changes(changes[])`, `create_task(...)`, `draft_message(...)`, `remember(text)`.

Rules (enforced in code, not just the prompt):

- Mutating tools only produce a **Proposal**. The client applies it via `POST /proposals/:id/apply`.
- Exception: if `actWithoutAsking` is on and the proposal is a single move ≤ 30 min of a non-protected event, auto-apply and show an undo toast.
- Stream tool-call labels to the UI as they happen ("Checked 2 calendars").
- Apply runs in a DB transaction plus a Google Calendar batch; on partial failure, roll back and show the error.
- Undo: store a `before` snapshot per change; available for 24 h.

### 6.6 Voice note pipeline

`upload audio → STT (timestamps) → LLM: title, type, 3-bullet summary, extracted tasks with suggested slots (via free-slot finder), goal link → Note.ready`. Show the waveform and "Transcribing…" while processing. "Schedule all" creates tasks plus task-block events for pending items.

---

## 7. API (REST, JSON)

```
GET    /me                         PATCH /me/settings
GET    /workspaces
GET    /tasks?filter=today|week|all&workspace=&bucket=
POST   /tasks                      PATCH /tasks/:id     DELETE /tasks/:id
POST   /tasks/bulk                 { ids[], action: today|tomorrow|date|spread|someday|drop, date? }
POST   /tasks/:id/block            { start }            -> creates task_block event
GET    /unfinished?workspace=&sort=oldest
GET    /slots?duration=30&days=7   -> free-slot finder
GET    /capacity?from=&to=         -> free time per day
GET    /events?from=&to=           POST /events   PATCH /events/:id   DELETE /events/:id
POST   /focus-sessions             PATCH /focus-sessions/:id (pause/stop)
GET    /seasons/current            GET /goals   POST /goals   PATCH /goals/:id
POST   /goals/:id/milestones       PATCH /milestones/:id
GET    /notes?type=&q=             POST /notes (multipart audio)   GET /notes/:id
POST   /notes/:id/schedule-all
GET    /channels                   GET /posts?from=&to=   POST /posts   PATCH /posts/:id
POST   /posts/:id/rewrite          { mode: voice|hook|shorter|cta|hashtags }
GET    /coach/threads              POST /coach/threads
POST   /coach/threads/:id/messages (SSE stream: tokens, tool_call, proposal)
POST   /proposals/:id/apply        POST /proposals/:id/undo   POST /proposals/:id/dismiss
GET    /memories                   DELETE /memories/:id
GET    /search?q=                  -> ⌘K: tasks, notes, events, threads
```

---

## 8. Interaction details

| Interaction                                             | Spec                                                                                                                           |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Popovers (settings, add to calendar, event, reschedule) | Radix Popover, white, radius 12–14, `--shadow-popover`, 150 ms fade+scale from 0.98                                            |
| Check a task                                            | Checkbox fills (120 ms), title strikes through, row fades after 600 ms into "completed" (if hidden) with an undo toast         |
| Drag task → calendar                                    | Ghost card follows cursor; target slot shows a dashed block plus a dark tooltip "Drop to schedule · Fri 11:30"; snap to 15 min |
| Drag event edge                                         | Resize in 15 min steps; live time label                                                                                        |
| Now line                                                | Red 1 px line + red time badge in the gutter; updates every minute                                                             |
| Current timeline block                                  | Purple-tinted card, "47m left" pill, pause/stop button                                                                         |
| Bulk select (Unfinished)                                | Click checkbox or ⇧-click for a range; dark floating bar slides up from the bottom (200 ms)                                    |
| Coach streaming                                         | Three-dot loader plus the live status line; proposal card animates in when complete                                            |
| Toasts                                                  | Bottom-centre, dark, 4 s, with Undo where applicable                                                                           |

### Keyboard shortcuts

| Key                         | Action                                                                       |
| --------------------------- | ---------------------------------------------------------------------------- |
| `⌘K`                        | Command palette                                                              |
| `N`                         | New task (quick add)                                                         |
| `V` / hold `Space` in Notes | Capture voice idea                                                           |
| `F`                         | Start focus on the current or next block                                     |
| `G` then `T/P/G/N/C/O`      | Go to Today / Planner / Goals / Notes / Content / Coach                      |
| `J / K`                     | Move selection in lists                                                      |
| `X`                         | Select task · `E` / `⌘↵` complete · `T` today · `M` tomorrow · `D` pick date |
| `[` / `]`                   | Previous / next week in Planner                                              |
| `Esc`                       | Close popover / cancel quick add                                             |

---

## 9. States checklist (build every one)

| Surface          | Loading                  | Empty                              | Error                                                |
| ---------------- | ------------------------ | ---------------------------------- | ---------------------------------------------------- |
| To-Do            | 4 skeleton rows          | Frame `01c` ("Your list is clear") | Inline retry row                                     |
| Today's plan     | Skeleton timeline        | "Nothing scheduled today"          | "Calendar not connected" + Connect                   |
| Needs a decision | Skeleton                 | "All caught up ✓"                  | Inline retry                                         |
| Planner grid     | Grid with shimmer events | Grid with no events                | Sync banner "Couldn't reach Google Calendar · Retry" |
| Notes            | Skeleton list            | "Capture your first idea" + mic    | Transcription failed → "Retry" on note               |
| Content          | Skeleton grid            | "Connect a channel"                | Channel sync error badge on card                     |
| Coach            | Thread skeleton          | Suggestion chips only              | Message-level "Couldn't finish · Retry"              |

---

## 10. Analytics events

`task_created {source: quick_add|palette|note|coach}`, `task_completed`, `task_rescheduled {from: row|bulk|decision|drag, target}`, `task_rolled {count}`, `slot_suggested_accepted {rank}`, `focus_started`, `focus_completed`, `proposal_shown`, `proposal_applied`, `proposal_undone`, `voice_note_recorded {duration}`, `note_tasks_scheduled {n}`, `post_scheduled {network}`, `palette_opened`, `palette_action {type}`.

---

## 11. QA acceptance (MVP)

- [ ] Sidebar shows exactly 6 nav items; the active item matches the route; Unfinished highlights **Today**.
- [ ] Quick add parses "Send invoice to PlaneX tomorrow 3pm !high 30m #studio" into the correct fields.
- [ ] Add to calendar offers 3 valid free slots that never overlap meetings or protected blocks.
- [ ] At shutdown time, unfinished tasks move to tomorrow, `rolledCount` increments, and they appear in Needs a decision.
- [ ] Coach never changes the calendar without Apply (except the ≤ 30 min auto-move setting), and Undo restores the exact previous state.
- [ ] Every component state in the `Components` page is implemented (hover, selected, completed, empty).
- [ ] Keyboard-only user can add, complete and reschedule a task and apply a coach proposal.
- [ ] Colour contrast of text on soft chips is ≥ 4.5:1. Orange-on-orange-soft at 12 px may fail; verify and darken to `#C77700` for text if needed.
