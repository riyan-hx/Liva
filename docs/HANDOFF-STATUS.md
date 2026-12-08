# Build status & handoff (read this first)

Branch `m0-foundation` (PR #1). Local-first app: Zustand + localStorage (`liva-v1`), no backend yet.

## Done

- M0 foundation: tokens, icons, brand, CI, Playwright/Vitest.
- Domain logic with tests (26 passing): quick-add parser, slot finder, rollover, goal status/drift (`lib/*.ts`).
- Store (`lib/store.ts`), seed data (`lib/seed.ts`), rule-based coach (`lib/coach.ts`).
- Shell: sidebar (6 nav items), command palette (⌘K), shortcuts, quick add, toaster, onboarding gate.
- Screens built: Onboarding (signin → connect → goal), Today, Today/Unfinished (decision list), calendar panel (Day/Week/Month/Year, drag/resize/drop).

## Not built yet (empty route folders exist under `app/`)

- `/planner` (week grid + 300px inspector: mini month, today's tasks, Inbox capture, suggested slots; `?welcome=1` should show the "Here's your week" modal from Figma 00d)
- `/focus/[eventId]`, `/goals` (+ add goal), `/notes` (+ recording), `/content`, `/coach`, `/settings/[section]`
- Real integrations: Google OAuth/Calendar, Claude API, Deepgram, DB — all simulated locally.
- e2e coverage beyond the shell; visual diffs vs `tests/visual/reference/*.png`.

## Notes

- Spec: `docs/PRD.md`, `docs/DEV-HANDOFF.md`, `docs/DEV-PLAN.md` (M1–M10). Figma: SUkKMRov3hS88LhrXJeyTN.
- Reuse `CalendarPanel`, `TodoCard`, `DecisionPanel`, `TodaysPlan`, store actions listed in `lib/store.ts`.
- Next.js here has breaking changes: read `node_modules/next/dist/docs/` first (see AGENTS.md).
- `completeOnboarding` pushes to `/planner?welcome=1`, which doesn't exist yet.
