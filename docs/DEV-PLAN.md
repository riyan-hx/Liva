# Liva — Development Plan

**Goal:** ship Liva as a working web app whose UI matches the Figma screens at 1728 px, with real behaviour behind every screen.

**Inputs:** [PRD.md](PRD.md) (what to build), [DEV-HANDOFF.md](DEV-HANDOFF.md) (tokens, components, data model, logic, API), and the [Figma file](https://www.figma.com/design/SUkKMRov3hS88LhrXJeyTN/Lumid-Liva) with its Screens, Components and User Flows pages.

**Starting point:** an empty folder with no code and no git yet. Node 24 and pnpm 11 are installed.

---

## 1. Strategy

Build in this order: **UI first, on fake data, then make it real.**

1. **Pixel-match first.** Build every screen as a clickable app on seed data that copies the Figma content (Riyan, LUMID AI, "Send SMM proposal…"). We're done with a screen when a screenshot of it at 1728×1028 matches the Figma frame.
2. **Then connect the logic one feature at a time:** database, auth, tasks, calendar, coach, voice, content. The screens don't change. Only the data source behind them moves from seed data to the API.
3. **Release in the PRD's phases** (MVP → v1.1 → v1.2), so something usable exists early.

Why this order: you can review and approve the look early, in the browser, before any backend cost, and visual bugs never get mixed up with logic bugs.

---

## 2. Tech stack (from DEV-HANDOFF §2, with concrete picks)

| Area            | Pick                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| App             | Next.js 15 (App Router) + React 19 + TypeScript (strict)                                                 |
| Package manager | pnpm                                                                                                     |
| Styling         | Tailwind CSS v4, theme = Liva CSS variables (DEV-HANDOFF §3)                                             |
| Primitives      | Radix UI · `cmdk` (⌘K) · `@dnd-kit` (drag and drop) · `sonner` (toasts)                                  |
| Dates           | `date-fns` + `date-fns-tz`; `chrono-node` for quick-add parsing                                          |
| Data            | Postgres + Prisma; TanStack Query on the client; Zustand for UI state                                    |
| Auth            | Auth.js (NextAuth) with Google; Calendar scope requested at the connect step                             |
| Background jobs | Inngest (rollover at each user's shutdown time, calendar sync, transcription)                            |
| AI              | Claude API: `claude-sonnet-5-5` for Coach tool use, `claude-haiku-5-5` for parsing, titles and summaries |
| Speech-to-text  | Deepgram (streaming, word timestamps). Can be swapped behind an interface                                |
| Storage         | S3-compatible (Cloudflare R2) for voice audio                                                            |
| Hosting         | Vercel (app) + Neon (Postgres)                                                                           |
| Quality         | ESLint, Prettier, Vitest (logic), Playwright (flows + screenshot comparison), Storybook (components)     |

---

## 3. Project structure

```
liva/
├─ app/
│  ├─ (auth)/signin/                     00a
│  ├─ (onboarding)/onboarding/connect|goal|week   00b–00d
│  ├─ (app)/layout.tsx                    AppShell = AppSidebar + <main>
│  ├─ (app)/today/page.tsx                01   ·  today/unfinished/page.tsx  01b
│  ├─ (app)/planner/ goals/ notes/ content/ coach/ settings/[section]/
│  ├─ (app)/focus/[eventId]/              03 (full screen, no sidebar)
│  └─ api/…                               route handlers (DEV-HANDOFF §7)
├─ components/
│  ├─ ui/          Button, Checkbox, Switch, Segmented, chips, Popover, Kbd, Avatar…
│  ├─ shell/       AppSidebar, NavItem, WorkspaceSwitcher, StreakCard, CommandPalette
│  ├─ tasks/       TaskRow, TaskList, QuickAdd, TodoSettings, AddToCalendar, DecisionList, BulkBar
│  ├─ calendar/    WeekGrid, EventBlock, EventPopover, RescheduleMenu, MiniMonth, NowLine
│  ├─ goals/ notes/ content/ coach/ onboarding/
├─ lib/            tokens, date utils, quick-add parser, slot finder, rollover, goal status
├─ server/         db (Prisma), services, coach tools, integrations (google, stt, claude)
├─ prisma/schema.prisma + seed.ts         seed = Figma content
├─ public/fonts, components/icons/*.tsx   icons exported from Figma
└─ tests/          unit/, e2e/, visual/ (Figma reference PNGs)
```

---

## 4. Milestones

Durations assume one full-time developer. Each milestone ends with a demo you can click through in the browser.

### M0 · Foundation (3 days)

- [ ] `git init`, Next.js + TS + Tailwind + ESLint/Prettier, pnpm scripts, CI (lint, typecheck, test).
- [ ] Tokens: `globals.css` from DEV-HANDOFF §3; Tailwind theme mapped to it; text styles as utility classes.
- [ ] Font: Helvetica Now Display if licensed, otherwise Inter (see Decisions).
- [ ] **Export assets from Figma:** all `icon/*` (≈35 SVGs → React components), logo, company avatars.
- [ ] Storybook + Playwright set up. Export Figma reference PNGs for all 18 frames at 1728×1028.
- **Done when:** an empty shell renders with the correct fonts and colours, and CI is green.

### M1 · Design system (1 week)

Build the Components page, plus the library components the screens use:

- [ ] Button (Primary / Secondary / Ghost / Inverse × sm / md), Kbd, Avatar, CompanyAvatar.
- [ ] Checkbox (3 states), Switch, Segment + Segmented Control.
- [ ] PriorityChip, StatusChip (with dropdown), DueChip (with date rules), StatusPill.
- [ ] NavItem + **AppSidebar** (6 items, workspace switcher, streak card, user row).
- [ ] **TaskRow** (Default / Hover / Selected / Completed), EventBlock (6 colours × default / selected / suggested / dragging).
- [ ] Popover, Menu, Modal, Toast foundations (radius, shadow, 150 ms motion).
- **Done when:** each component has a Storybook story per Figma variant, and screenshot tests pass.

### M2 · All screens on seed data: a clickable app (2 weeks)

Build every frame to match the design, using seed data. Navigation follows the Figma prototype.

| #     | Screen         | Figma node                          | Notes                                                      |
| ----- | -------------- | ----------------------------------- | ---------------------------------------------------------- |
| 1     | Today          | `1:303`                             | To-Do, week calendar, Today's plan, Needs a decision       |
| 2     | To-Do popovers | `1:973`                             | Quick add, To-Do settings, Add to calendar                 |
| 3     | Unfinished     | `1:4501`                            | Filters, bulk bar, day-capacity rail                       |
| 4     | Today empty    | `5:3390`                            |                                                            |
| 5     | ⌘K palette     | `5:4328`                            | `cmdk`                                                     |
| 6     | Planner        | `1:1601`                            | WeekGrid, event popover, reschedule menu, inspector, Inbox |
| 7     | Focus mode     | `7:2964`                            |                                                            |
| 8     | Goals          | `1:2446`                            | Trajectory chart (SVG), goal cards, drift banner           |
| 9     | Add goal       | `8:2661`                            |                                                            |
| 10    | Notes          | `1:2861`                            | List, player, transcript, summary                          |
| 11    | Recording      | `7:2995`                            |                                                            |
| 12    | Content        | `1:3428`                            | Channel × day grid, post panel                             |
| 13    | Coach          | `1:3241`                            | Threads, chat, proposal card, context rail                 |
| 14    | Settings       | `8:2884`                            |                                                            |
| 15–18 | Onboarding     | `6:2158` `6:2172` `6:2214` `7:2182` |                                                            |

- [ ] Local UI interactions work with no backend: checking tasks, filters, popovers open and close, drag-and-drop in memory, segmented controls.
- **Done when:** all 18 screens match their Figma references (visual diff under 2% at 1728 px), and the 8 user flows click through end to end.
- **Your review point:** approve the look before backend work starts.

### M3 · Core data: tasks, Today, rollover (2 weeks) — _MVP_

- [ ] Prisma schema (DEV-HANDOFF §5), migrations, seed; Auth.js Google sign-in; workspaces.
- [ ] Task API + TanStack Query with optimistic updates; workspace switcher filters everything.
- [ ] **Quick-add parser** (`lib/quickadd.ts`) with unit tests for every pattern in DEV-HANDOFF §6.1.
- [ ] To-Do settings persisted; completed footer; empty, loading and error states.
- [ ] **Rollover job** at the user's shutdown time; Needs a decision; Unfinished with bulk actions and Someday/Drop.
- [ ] Settings → Planning & rollover.
- **Done when:** QA checks for quick add and rollover (DEV-HANDOFF §11) pass on real data.

### M4 · Calendar, scheduling, focus (2 weeks) — _MVP_

- [ ] Google Calendar OAuth connect (onboarding step 00b), two-way sync (incremental sync tokens + webhook channels).
- [ ] Planner Week/Day on real events: drag to move and resize (15 min snap), event popover, reschedule menu, now-line.
- [ ] **Free-slot finder** + day capacity (`lib/slots.ts`, unit tested); Add to calendar; Block on calendar; Inbox scheduling.
- [ ] Focus mode + FocusSession; streak card; Today's plan timeline is live (current block, time left, Join).
- **Done when:** a task can go from quick add → calendar slot → focus → done, synced with Google.

### M5 · Coach (2 weeks) — _MVP_

- [ ] Claude tool-use loop on the server with the tools from DEV-HANDOFF §6.5; SSE streaming of tokens, tool-call chips and proposals.
- [ ] Proposal apply/undo (transaction + Google batch), 24 h undo, Act-without-asking rule enforced in code.
- [ ] Threads, memory (view and delete), context rail, suggestion chips; Settings → Coach & privacy.
- [ ] "Let coach reschedule all" (Unfinished) and the coach-drafted week banner (Today/Planner).
- **Done when:** "Plan Thursday around the clash" produces a correct proposal that applies and undoes cleanly.

### M6 · Onboarding (4 days) — _MVP_

- [ ] 00a–00d with real sign-in, calendar connect (skippable), season goal, coach-drafted first week.
- **Done when:** a new account reaches a planned Today in under 2 minutes.

> **MVP release** after M6: deploy to production, invite first users, turn on analytics (DEV-HANDOFF §10).

### M7 · Goals & season (1 week) — _v1.1_

- [ ] Seasons, goals, milestones, cadence; goal-status job; trajectory chart on real data; plans-kept %.
- [ ] Add goal modal → coach proposes milestones and blocks; drift detection banner → Apply fix.

### M8 · Notes & voice (1.5 weeks) — _v1.1_

- [ ] Recording (MediaRecorder, hold-Space), upload to R2, Deepgram transcription with timestamps.
- [ ] Claude pipeline: title, type, summary, extracted tasks with suggested slots; Schedule all.
- [ ] Player with waveform scrubbing and speed; transcript highlighting; search across transcripts.
- [ ] ⌘K palette goes live (search API, actions, Ask Coach); Planner Month/Year views; Gmail read and draft for Coach.

### M9 · Content (2 weeks) — _v1.2_

- [ ] Channels (LinkedIn, X, Instagram) connect + sync; posts CRUD; grid with drag between days.
- [ ] Post panel rewrite chips (Claude), best-time suggestion, gap detection, repurpose from notes.
- [ ] Direct publishing (per-platform API approval required; see Risks).

### M10 · Hardening (ongoing, 1 week before each release)

- [ ] Accessibility pass (keyboard-only flows, focus rings, contrast fixes such as orange text → `#C77700`).
- [ ] Performance budget (Today interactive under 1.5 s), error and empty states everywhere, Sentry, analytics.
- [ ] Full QA checklist (DEV-HANDOFF §11), Playwright e2e for all 8 user flows.

**Timeline:** MVP is about **9–10 weeks**, v1.1 about **3 more weeks**, v1.2 about **2–3 more weeks**.

---

## 5. How we keep the UI exact

- **Tokens only:** no raw hex or px values in components; everything goes through the CSS variables and Tailwind theme.
- **Figma is the reference:** before each screen, pull its node via the Figma tools for exact spacing; after building it, compare a Playwright screenshot against the exported Figma PNG (`tests/visual`).
- **Seed data = Figma copy,** so the comparison is like for like.
- **Linked-library components** (Button, Calendar Event, icons) are read-only in Figma but can be inspected and exported. They are rebuilt as our own components.
- If the code and Figma disagree, Figma wins for visuals and the PRD wins for behaviour. Anything unclear goes to the open questions in the PRD, not a guess.

---

## 6. Risks

| Risk                                                                                                                   | Impact                          | Mitigation                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Google OAuth verification** for Calendar (sensitive scope) and Gmail (restricted scope; needs a security assessment) | Public launch blocked for weeks | Start verification in M3. Run as a "testing" app (100 users) until approved. Keep Gmail in v1.1  |
| Social APIs (LinkedIn/Instagram publishing needs app review)                                                           | v1.2 publishing delayed         | Ship scheduling + reminders first (PRD already says so)                                          |
| Helvetica Now licence                                                                                                  | Can't ship the exact font       | Decide in M0; Inter fallback is tuned in tokens                                                  |
| LLM and STT cost per user                                                                                              | Margin                          | Haiku for cheap tasks, cache context, per-user limits (PRD open question 5)                      |
| Calendar sync edge cases (recurring events, time zones)                                                                | Wrong slots                     | Use Google's expanded instances; all logic in the user's TZ; heavy unit tests on the slot finder |
| Coach making bad changes                                                                                               | Trust                           | Proposal-only by default, enforced server-side, 24 h undo                                        |

---

## 7. Decisions needed before M0

| #   | Decision                                             | Recommended default                                                         |
| --- | ---------------------------------------------------- | --------------------------------------------------------------------------- |
| 1   | Stack above OK?                                      | Yes, Next.js + Postgres + Vercel/Neon                                       |
| 2   | Font                                                 | Buy the Helvetica Now Display web licence; otherwise Inter                  |
| 3   | Speech-to-text provider                              | Deepgram                                                                    |
| 4   | Where the code lives                                 | A new git repo in this folder, pushed to GitHub (private)                   |
| 5   | Accounts you'll create (I can't create them for you) | Google Cloud project (OAuth), Anthropic API key, Neon, Vercel, Deepgram, R2 |

---

## 8. How we'll work

- One milestone at a time. Each ends with a running demo in the browser preview and a short review from you.
- Within M2, screens are built in flow order: shell → Today → Unfinished → Planner → Focus → Coach → Goals → Notes → Content → Settings → Onboarding.
- Commits per screen or feature on a branch; a PR per milestone.
