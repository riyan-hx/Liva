# Liva — Product Requirements Document (v1)

|                    |                                                                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Product**        | Liva: AI productivity app for people running several projects at once                                                                  |
| **Status**         | Ready for engineering handoff                                                                                                          |
| **Design source**  | [Figma: Lumid Liva](https://www.figma.com/design/SUkKMRov3hS88LhrXJeyTN/Lumid-Liva). Pages: `Screens`, `Components`, `User Flows`      |
| **Companion docs** | [DEV-HANDOFF.md](DEV-HANDOFF.md): tokens, components, data model, logic, APIs · [DEV-PLAN.md](DEV-PLAN.md): milestones and build order |
| **Date**           | 8 Dec 2026                                                                                                                             |

---

## 1. Summary

Liva puts a person's tasks, calendar, goals, voice notes, social content and an AI coach in one desktop app. The first user is a founder who runs several workspaces at once (for example LUMID AI, LUMID Studio, college and personal life). Today that work is spread across a to-do app, Google Calendar, Notion, a voice-memo app and a content scheduler, and nothing connects daily tasks to the season's goals.

Liva's core promise is **"nothing gets lost, and the plan protects what matters"**:

- Every task has a home: a day, a time block, or a decision.
- Unfinished work rolls forward visibly, and you are asked to decide on it. It never disappears silently.
- The coach drafts your week around your goals and asks before it makes larger changes.

## 2. Goals and non-goals

### Goals

1. Let a user plan, run and close out a day from a single screen (**Today**).
2. Tie daily work to 12-week **season** goals and show drift early.
3. Get voice ideas into tasks in under 10 seconds.
4. Let the AI coach act on the calendar and tasks safely, through proposed changes the user can preview, apply or tweak.
5. Plan social content across channels next to the work calendar.

### Non-goals (v1)

- Team collaboration (shared tasks, assignment, comments). Liva v1 is single-user with multiple workspaces.
- Mobile app. v1 is desktop web at 1280 px and wider. The iPhone voice-capture source shown in Notes ("recorded on iPhone") is v1.1.
- Publishing posts directly. v1 schedules and reminds; direct API publishing is v1.2.
- Billing or a public team plan.

## 3. Target user

**Primary persona: the multi-venture founder.** Runs 2–3 companies or projects plus studies. Plans in seasons of about 12 weeks. Thinks out loud through voice notes, posts on LinkedIn, X and Instagram, and loses tasks between tools. Wants an assistant that does the shuffling, but keeps the final say.

**Jobs to be done**

- "When my day blows up, help me re-plan in one click without dropping anything."
- "When I have an idea on the move, capture it and turn it into tasks later."
- "Tell me early when a goal is slipping, and what to change."

## 4. Information architecture

The main navigation has **six destinations, and only six**. These are fixed by the Home design.

| #   | Nav item                | Route               | Purpose                                                             |
| --- | ----------------------- | ------------------- | ------------------------------------------------------------------- |
| 1   | **Today**               | `/today`            | Daily command centre: To-Do, week calendar, today's plan, decisions |
| 1b  | ↳ Unfinished (sub-view) | `/today/unfinished` | Full rollover review. Opened from "Needs a decision → See all"      |
| 2   | **Planner**             | `/planner`          | Calendar (Day/Week/Month/Year), inspector, Inbox                    |
| 3   | **Goals**               | `/goals`            | Season overview, goal progress, milestones                          |
| 4   | **Notes**               | `/notes`            | Voice and text notes, transcripts, AI summaries, extracted tasks    |
| 5   | **Content**             | `/content`          | Multi-channel content calendar and AI post assistant                |
| 6   | **Coach**               | `/coach`            | AI chat threads that can read and act on everything above           |

**Global (on every screen):** sidebar (logo + search, workspace switcher, nav, focus-streak card, user row + settings), ⌘K command palette, notifications bell, **New task** button.

### Removed from the earlier design

These items appeared in older frames and are **out of scope**:

- Nav items **Founder HQ**, **Focus** and **Insights**. Focus is now an action ("Start focus" on any time block), and insights live inside Goals and Coach.
- **Unfinished** as a top-level nav item. It is now a sub-view of Today.
- The **Workspaces** list in the sidebar. Use the workspace switcher instead.

## 5. Functional requirements

Priority: **P0** = MVP launch blocker, **P1** = launch target, **P2** = fast follow.

### 5.1 Global

| ID  | Requirement                                                                                                                           | Pri |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | --- |
| G-1 | Sidebar with 6 nav items. The active item gets a white pill. Matches `App Sidebar` component (Active = route).                        | P0  |
| G-2 | Workspace switcher: "All workspaces" or a single workspace. Filters every screen's data.                                              | P0  |
| G-3 | ⌘K command palette: Ask Coach, actions (New task `N`, Capture voice `V`, Start focus `F`), jump-to, and task search. See frame `01d`. | P1  |
| G-4 | Focus streak card: consecutive days with at least 1 completed focus session; 7-segment weekly bar.                                    | P1  |
| G-5 | Notifications bell: coach proposals, meeting starts, rollover summary.                                                                | P1  |
| G-6 | Settings (gear in user row): profile, calendar connections, shutdown time (default 9 PM), coach permissions.                          | P0  |

### 5.2 Today (`01 — Home / Today`)

| ID   | Requirement                                                                                                                                                                                                                                                                                                     | Pri |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| T-1  | Header: time-aware greeting ("Good morning, {first name}"), date chip, and planned deep-work total chip.                                                                                                                                                                                                        | P0  |
| T-2  | **To-Do card** with open count, a filter segmented control (Today / This week / All), a settings gear, and **+ Add task**.                                                                                                                                                                                      | P0  |
| T-3  | Task list grouped by due bucket (Today, This week, …). Each row has a drag handle, checkbox, title, meta (workspace · estimate), Due chip, Priority chip, Status chip, add-to-calendar and more actions.                                                                                                        | P0  |
| T-4  | **Quick add** (inline, top of the To-Do): natural-language parsing of date, time and priority while typing (e.g. "Send invoice to PlaneX tomorrow 3pm !high"). Pickers for date, priority, workspace and estimate; "Block on calendar" toggle with a preview of the slot. `Enter` adds the task, `Esc` cancels. | P0  |
| T-5  | **To-Do settings** popover: group by, sort by, default filter; show or hide date, priority, status and completed tasks; carry over unfinished tasks; auto-block today's tasks; reset to default.                                                                                                                | P1  |
| T-6  | **Add to calendar** popover: suggested free slots (today and tomorrow) sized to the task's estimate, plus "Pick a date & time…".                                                                                                                                                                                | P0  |
| T-7  | Completed-this-week footer ("1 completed this week · Show").                                                                                                                                                                                                                                                    | P1  |
| T-8  | **Embedded week calendar** (same engine as Planner) with a coach-drafted-week banner (Review / Keep plan).                                                                                                                                                                                                      | P0  |
| T-9  | **Today's plan** timeline: time ranges, colour bar per goal/calendar, done check, current block highlighted with time left and pause, meeting rows with avatars and Join.                                                                                                                                       | P0  |
| T-10 | **Needs a decision**: unfinished tasks grouped From yesterday / Earlier this week / Older than a week. Each shows the roll count (red at ≥3) with **Today** and **Pick date**. "See all N ›" opens Unfinished.                                                                                                  | P0  |
| T-11 | **Empty state** (frame `01c`): "Your list is clear" with Add task / Plan my day with Coach; timeline and decisions show their own empty states.                                                                                                                                                                 | P0  |

### 5.3 Unfinished (`01b — Today / Unfinished`)

| ID  | Requirement                                                                                                                                                                                      | Pri |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- |
| U-1 | Breadcrumb "‹ Today / Unfinished". Title, search, and **Let coach reschedule all**.                                                                                                              | P0  |
| U-2 | Workspace filter tabs with counts; sort (oldest first by default).                                                                                                                               | P0  |
| U-3 | Coach insight banner when tasks have rolled 3+ times: suggests split or drop (**Split & drop**, **Not now**).                                                                                    | P1  |
| U-4 | Multi-select with checkboxes; the floating bulk bar offers Today, Tomorrow, Pick date, Spread across week, and clear.                                                                            | P0  |
| U-5 | Row hover actions: Today, Tomorrow, Pick date, Someday, Drop.                                                                                                                                    | P0  |
| U-6 | **Drop onto a day** capacity rail: free hours per day after meetings and focus blocks, with a fill bar (green → orange → red) and a coach pick for the current selection. Rows are drag targets. | P1  |

### 5.4 Planner (`02 — Planner / Week`)

| ID  | Requirement                                                                                                                                                                                                                   | Pri |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| P-1 | Views: Day / Week / Month / Year; prev / Today / next; search; + new event.                                                                                                                                                   | P0  |
| P-2 | Week grid: all-day row (season banner, all-day events), hour rows, red now-line with time badge, weekend shading.                                                                                                             | P0  |
| P-3 | Events coloured by goal or calendar (6 colours, see `Calendar Event`). Drag to move, drag the edge to resize.                                                                                                                 | P0  |
| P-4 | Event popover: title, date/time, calendar, linked goal, Focus mode + blocking toggle, alert, coach insight, **Start focus**, Edit.                                                                                            | P0  |
| P-5 | Reschedule menu (right-click / overflow): Today, Tomorrow, This weekend, Next week, Pick a date…, Time-block it, Let coach find a slot, Move to Inbox.                                                                        | P0  |
| P-6 | Inspector rail: mini month calendar with the current week highlighted, Today's tasks (n of m) with inline Tomorrow / Next week, and a rollover notice.                                                                        | P0  |
| P-7 | **Inbox** (ideas and someday tasks): capture input with mic. Items can show a free-slot suggestion (Add) or Auto-schedule / Today. Dragging an item onto the grid schedules it. A dashed "Suggested" block previews the slot. | P1  |

### 5.5 Goals (`04 — Goals / Season`)

| ID   | Requirement                                                                                                                      | Pri |
| ---- | -------------------------------------------------------------------------------------------------------------------------------- | --- |
| GO-1 | Season header (name, date range), Season review, **Add goal**.                                                                   | P0  |
| GO-2 | Stats: days in, days left, plans kept %, deep-work hours.                                                                        | P0  |
| GO-3 | Trajectory chart per goal across 12 weeks with On track / Adjust / Off track bands, a Today marker, and a dashed projection.     | P1  |
| GO-4 | Goal cards: icon, status pill, title, metric line, progress bar %, milestones checklist, cadence row ("3 sessions / week · 6h"). | P0  |
| GO-5 | Coach drift banner explaining the cause and fix, with **Apply fix** and **Chat with coach**.                                     | P1  |
| GO-6 | A season holds at most 3 active goals, to keep focus.                                                                            | P1  |

### 5.6 Notes (`05 — Notes & Voice ideas`)

| ID  | Requirement                                                                                                                                                                                | Pri |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- |
| N-1 | List column: search notes and transcripts; **Capture a voice idea** (hold `Space`); filters All / Voice / Ideas / Meetings; grouped by date; row shows waveform, duration and linked goal. | P0  |
| N-2 | Detail: breadcrumb, Share, coach-generated title badge, type tag, metadata, audio player (play, waveform scrub, time, speed 1×/1.5×/2×).                                                   | P0  |
| N-3 | Transcript with timestamps; the active segment is highlighted during playback; auto-punctuated.                                                                                            | P0  |
| N-4 | Summary card: bullet summary, **Tasks found** with suggested dates (slot / Tomorrow / Inbox), **Schedule all**, **Keep as note**.                                                          | P0  |
| N-5 | Links: goal tag, people, + Add tag.                                                                                                                                                        | P1  |

### 5.7 Content (`12 — Content Calendar`)

| ID  | Requirement                                                                                                                                                                                                    | Pri |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| C-1 | Header: week range, posts planned, Week / Month / List views, **New post**.                                                                                                                                    | P1  |
| C-2 | Channel cards: account, sync status, post count (LinkedIn, X, Instagram × n accounts).                                                                                                                         | P1  |
| C-3 | Grid: channel rows × day columns; post cards with thumbnail, title, time, state dot (Published, Scheduled, Draft, Idea). Ideas use dashed borders.                                                             | P1  |
| C-4 | Gap detection footer ("Instagram AI has nothing on Thu–Fri").                                                                                                                                                  | P2  |
| C-5 | Post panel: per-channel tabs, "Repurposed from voice note" provenance, preview, AI rewrite chips (In my voice, Stronger hook, Shorter, Add CTA, Hashtags), best-time card, **Schedule**, "Also make X thread". | P1  |
| C-6 | Content ideas row sourced from voice notes and wins, with **Repurpose with AI**.                                                                                                                               | P2  |

### 5.8 Coach (`07 — AI Coach`)

| ID   | Requirement                                                                                                                                                                                               | Pri |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| CO-1 | Thread list (Today / Earlier) with workspace avatar; + new thread.                                                                                                                                        | P0  |
| CO-2 | Chat: user bubbles (blue, right); coach messages with tool-use chips ("Checked 2 calendars", "Read HeyLearn AI thread", "Goals").                                                                         | P0  |
| CO-3 | **Proposed changes card**: day, list of blocks with tags (Protected / New / Moved), **Apply to calendar**, **Tweak**, side effects ("Emails the client for you"). Nothing changes until the user applies. | P0  |
| CO-4 | Streaming / working state ("Reading 6 notes and 2 meeting transcripts…").                                                                                                                                 | P0  |
| CO-5 | Suggestion chips: Plan my day, What's slipping?, Summarize this week, Draft outreach message.                                                                                                             | P1  |
| CO-6 | Composer: attach, workspace scope chip, **Use memory** chip, mic, send.                                                                                                                                   | P0  |
| CO-7 | Context rail: Looking at (sources and counts), Remembers (memories), and the **Act without asking** toggle (small moves under 30 min only).                                                               | P1  |

### 5.9 Onboarding (`00a`–`00d`)

| ID  | Requirement                                                                                                                                                                                                                         | Pri |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| O-1 | Sign in with Google (also grants Calendar scope) or Apple.                                                                                                                                                                          | P0  |
| O-2 | Step 1: connect one or more Google calendars (skippable; re-prompted on day 2) and pick workspaces.                                                                                                                                 | P0  |
| O-3 | Step 2: the coach asks one question, "the one goal that would make this season feel like a win", with goals suggested from the calendar. Up to 3 goals.                                                                             | P0  |
| O-4 | Step 3: **show the week first**. The coach drafts the week (protects focus, places tasks before shutdown, moves clashes, keeps rest days) and summarises it over the Planner. Review changes, or "Looks good", which goes to Today. | P0  |

### 5.10 Focus mode (`03`)

| ID  | Requirement                                                                                                                                                                | Pri |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| F-1 | Full-screen dark timer started from an event (Start focus), ⌘K, or `F`. Shows goal pill, block title, countdown, progress, end time, and the session checklist (subtasks). | P0  |
| F-2 | Pause / End session. Ending logs a FocusSession, updates the streak, and returns to the previous screen.                                                                   | P0  |
| F-3 | Shows blocked apps (if Focus mode + blocking is on) and the next event.                                                                                                    | P1  |

### 5.11 Settings (`08`)

Sections: Profile, Calendars & accounts, Workspaces, **Planning & rollover** (shutdown time, carry over, auto-block, working hours, week start, time zone), **Coach & privacy** (act without asking, use memory, manage memories, voice-audio retention), Notifications, Keyboard shortcuts. **P0** for Planning & rollover and Coach & privacy.

Other added frames: **05b Recording** (mic pulse, live waveform and transcript, Cancel / Stop & save; release Space to stop) and **04b Add goal** (goal, measure, workspace, cadence, coach-suggested best time, colour; the coach then proposes milestones and blocks).

## 6. User flows

Diagrams are in Figma on the **User Flows** page. The clickable version is on the Screens page (Present ▶, pick a flow).

1. **Onboarding:** Sign in → Connect calendar & workspaces → Coach asks for the season goal → _(system: coach drafts week)_ → Your week, drafted → Today.
2. **Plan & run the day:** Today → Quick add (`N`) → Add to calendar (free slot) → Planner, event placed → Start focus → Focus mode → End → task done, streak +1.
3. **Nothing gets lost:** _(system: 9 PM shutdown rolls unfinished tasks)_ → Today · Needs a decision → See all → Unfinished → select + bulk bar → _decide: Today / Tomorrow / Pick date / Spread / Someday / Drop_ → or "Let coach reschedule all" → Coach proposal → Apply → calendar updated (Undo 24 h).
4. **Voice idea → tasks:** Notes (or ⌘K → V, hold Space) → Recording → Stop & save → _(system: transcribe, title, summarise, extract tasks)_ → Note detail · Tasks found → Schedule all → Planner / Inbox.
5. **Goals:** Goals → Add goal → _(system: coach proposes milestones + weekly blocks)_ → _decide on drift_ → Apply fix / Chat with coach → back on track.
6. **Content:** Content → Repurpose with AI / New post → Post panel rewrite chips → best time → Schedule.
7. **Ask Coach anywhere:** ⌘K → Ask Coach (⌘↵) → Coach thread (tools run) → _decide: proposal_ → Apply → Planner + Today updated.
8. **Settings:** sidebar gear → Settings → change rollover time, coach permissions or memory.

## 7. AI behaviour rules

1. **Propose, don't impose.** Any change touching more than one item, anything over 30 min, or anything outside the user's own data (sending email) needs an explicit Apply. "Act without asking" only covers moves under 30 min within the user's calendar.
2. **Protect focus blocks.** Blocks marked Protected are never moved without asking.
3. **Show your work.** Every coach answer lists the sources it read (tool-use chips).
4. **Memory is visible and editable.** Everything the coach "remembers" is listed in the Context rail and can be deleted.
5. **Undo everything.** Every applied proposal can be undone in one step for 24 h.

## 8. Non-functional requirements

| Area          | Requirement                                                                                                                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Performance   | Today interactive in under 1.5 s on broadband; drag-and-drop at 60 fps; quick-add parse under 50 ms (client-side).                                                                           |
| Reliability   | Optimistic UI with server reconciliation; calendar sync conflicts surfaced, never silently overwritten.                                                                                      |
| Privacy       | Voice audio and transcripts encrypted at rest; coach memory per user and deletable; no training on user data.                                                                                |
| Accessibility | WCAG 2.2 AA: full keyboard support (see shortcuts in DEV-HANDOFF), focus rings, a keyboard alternative for drag-and-drop (reschedule menu), colour never the only signal (chips carry text). |
| Platforms     | Desktop Chrome, Safari, Edge and Firefox (latest 2). Min width 1280 px; design canvas 1728 px.                                                                                               |
| Time          | All times in the user's time zone; week starts Monday (setting).                                                                                                                             |

## 9. Integrations

| Integration                  | Use                                                    | Phase |
| ---------------------------- | ------------------------------------------------------ | ----- |
| Google Calendar (read/write) | Events, free/busy, time blocks                         | MVP   |
| Gmail (read, draft)          | Coach context, outreach drafts                         | v1.1  |
| Speech-to-text               | Voice notes, meeting transcripts                       | MVP   |
| LLM (Claude)                 | Coach, summaries, task extraction, rewriting           | MVP   |
| LinkedIn / X / Instagram     | Account sync, analytics, best time; publishing in v1.2 | v1.1  |

## 10. Success metrics

| Metric                                                     | Target (90 days post-launch) |
| ---------------------------------------------------------- | ---------------------------- |
| Weekly active users who plan at least 4 days/week in Today | 60% of WAU                   |
| Tasks resolved from "Needs a decision" within 48 h         | ≥ 70%                        |
| Tasks rolled 3+ times                                      | < 10% of open tasks          |
| Coach proposals applied (vs dismissed)                     | ≥ 50%                        |
| Voice note → at least 1 scheduled task                     | ≥ 40% of voice notes         |
| "Plans kept" (scheduled blocks completed)                  | ≥ 65%                        |

## 11. Release plan

| Phase    | Scope                                                                                                                                                                      |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MVP**  | Onboarding (00a–00d), Settings, Focus mode, Global shell, Today (+ quick add, empty state, Unfinished), Planner (Week/Day), Google Calendar sync, Coach (chat + proposals) |
| **v1.1** | Goals and Season, Notes and voice, ⌘K palette, Inbox, Month/Year views, Gmail                                                                                              |
| **v1.2** | Content calendar, channel sync, AI post assistant, direct publishing                                                                                                       |

## 12. Open questions

1. Font licensing: Helvetica Now Display needs a web licence. Buy it, or ship Inter as the fallback?
2. Will the focus streak count weekends?
3. Is "Season" fixed at 12 weeks or user-defined?
4. Does the coach send email directly (with Apply) in MVP, or only draft?
5. Pricing and free-tier limits for coach usage.
