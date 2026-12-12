import { addDays, addMinutes, startOfDay } from "date-fns";
import { at, iso, weekStart } from "./dates";
import type {
  CalendarEvent,
  Channel,
  CoachMessage,
  CoachThread,
  ContentPost,
  EventColor,
  EventKind,
  Goal,
  Memory,
  Milestone,
  Note,
  Season,
  Task,
  UserSettings,
  Workspace,
} from "./types";

export interface Seed {
  user: Pick<UserSettings, "name" | "role">;
  workspaces: Workspace[];
  season: Season;
  goals: Goal[];
  milestones: Milestone[];
  tasks: Task[];
  events: CalendarEvent[];
  notes: Note[];
  channels: Channel[];
  posts: ContentPost[];
  threads: CoachThread[];
  messages: CoachMessage[];
  memories: Memory[];
}

/** Seed data mirrors the Figma copy (Riyan, LUMID AI, "Send SMM proposal…"), placed relative to `now`. */
export function buildSeed(now: Date): Seed {
  const monday = weekStart(now, 1);
  const day = (n: number) => addDays(monday, n);
  const id = (p: string, n: number) => `${p}${n}`;

  const workspaces: Workspace[] = [
    { id: "ws-ai", name: "LUMID AI", color: "blue", avatar: "lumid-ai" },
    { id: "ws-studio", name: "LUMID Studio", color: "green", avatar: "lumid-studio" },
    { id: "ws-college", name: "College", color: "orange" },
    { id: "ws-personal", name: "Personal", color: "gray" },
  ];

  const season: Season = {
    id: "season-1",
    name: "Season 1",
    startDate: iso(addDays(monday, -35)),
    endDate: iso(addDays(monday, 48)),
  };

  const goals: Goal[] = [
    {
      id: "g-psy",
      seasonId: season.id,
      workspaceId: "ws-ai",
      title: "Validate with 15 psychologists",
      color: "red",
      metric: { label: "episodes published", current: 5, target: 12, unit: "episodes" },
      cadence: { sessionsPerWeek: 3, hoursPerWeek: 6 },
    },
    {
      id: "g-run",
      seasonId: season.id,
      workspaceId: "ws-personal",
      title: "Final-year project",
      color: "green",
      metric: { label: "Long run", current: 14, target: 21, unit: "km" },
      cadence: { sessionsPerWeek: 4, hoursPerWeek: 5 },
    },
    {
      id: "g-evo",
      seasonId: season.id,
      workspaceId: "ws-ai",
      title: "Launch Lumid Evo v1",
      color: "violet",
      metric: { label: "milestones done", current: 4, target: 11, unit: "milestones" },
      cadence: { sessionsPerWeek: 5, hoursPerWeek: 12 },
    },
  ];

  const ms = (goalId: string, titles: [string, boolean][]) =>
    titles.map(([title, done], i): Milestone => ({
      id: `${goalId}-m${i}`,
      goalId,
      title,
      done,
      order: i,
    }));
  const milestones: Milestone[] = [
    ...ms("g-psy", [
      ["Channel trailer live", true],
      ["Episodes 1 & 2 published", true],
      ["Batch film 3 & 4", false],
      ["Reach 1,000 subscribers", false],
    ]),
    ...ms("g-run", [
      ["Run 5K without stopping", true],
      ["10K race (Feb 8)", true],
      ["14K long run", false],
      ["Race day · Mar 22", false],
    ]),
    ...ms("g-evo", [
      ["New planner engine", true],
      ["Onboarding flow", false],
      ["Mobile focus timer", false],
      ["Public launch", false],
    ]),
  ];

  let sort = 0;
  const task = (t: Partial<Task> & Pick<Task, "id" | "title" | "workspaceId">): Task => ({
    dueHasTime: false,
    priority: "none",
    status: "not_started",
    bucket: "scheduled",
    rolledCount: 0,
    needsDecision: false,
    sortOrder: sort++,
    createdAt: iso(addDays(now, -3)),
    ...t,
  });
  const yesterday = addDays(startOfDay(now), -1);
  const today430 = at(now, "16:30");
  const rolled = (daysAgo: number, count: number) => ({
    dueAt: iso(addDays(startOfDay(now), 1)),
    rolledCount: count,
    lastRolledAt: iso(addDays(at(now, "21:00"), -daysAgo)),
    needsDecision: true,
  });

  const tasks: Task[] = [
    task({
      id: "t1",
      workspaceId: "ws-studio",
      title: "Send SMM proposal — retainers",
      projectLabel: "Retainers",
      estimateMin: 30,
      priority: "high",
      status: "in_progress",
      dueAt: iso(yesterday),
    }),
    task({
      id: "t2",
      workspaceId: "ws-studio",
      title: "HeyLearn AI · Malayalam captions",
      estimateMin: 90,
      priority: "high",
      status: "in_progress",
      dueAt: iso(today430),
      dueHasTime: true,
    }),
    task({
      id: "t3",
      workspaceId: "ws-studio",
      title: "PlaneX brochure · 40 reels",
      estimateMin: 120,
      priority: "medium",
      status: "review",
      dueAt: iso(addDays(startOfDay(now), 1)),
    }),
    task({
      id: "t4",
      workspaceId: "ws-studio",
      title: "Pulse posters · round 2",
      estimateMin: 60,
      priority: "low",
      dueAt: iso(addDays(startOfDay(now), 2)),
    }),
    task({
      id: "t5",
      workspaceId: "ws-ai",
      title: "Reply to Najim about the pilot",
      estimateMin: 15,
      priority: "medium",
      status: "done",
      dueAt: iso(startOfDay(now)),
      completedAt: iso(addDays(now, -0.1)),
    }),
    // Needs a decision
    task({
      id: "d1",
      workspaceId: "ws-ai",
      goalId: "g-evo",
      projectLabel: "Evo v1",
      title: "Write Evo changelog",
      estimateMin: 45,
      priority: "medium",
      ...rolled(1, 3),
    }),
    task({
      id: "d2",
      workspaceId: "ws-college",
      projectLabel: "College",
      title: "Submit seminar abstract",
      estimateMin: 10,
      priority: "medium",
      ...rolled(1, 1),
    }),
    task({
      id: "d3",
      workspaceId: "ws-studio",
      projectLabel: "Retainers",
      title: "Send SMM proposal follow-up",
      estimateMin: 30,
      priority: "low",
      ...rolled(1, 1),
    }),
    task({
      id: "d4",
      workspaceId: "ws-ai",
      projectLabel: "Pilot",
      title: "Outreach log — November",
      estimateMin: 15,
      priority: "low",
      ...rolled(4, 2),
    }),
    task({
      id: "d5",
      workspaceId: "ws-studio",
      projectLabel: "40 reels",
      title: "PlaneX brochure revisions",
      estimateMin: 25,
      priority: "low",
      ...rolled(4, 1),
    }),
    task({
      id: "d6",
      workspaceId: "ws-ai",
      projectLabel: "Admin",
      title: "Clean up Notion workspace",
      estimateMin: 60,
      priority: "low",
      ...rolled(10, 5),
    }),
    task({
      id: "d7",
      workspaceId: "ws-ai",
      goalId: "g-evo",
      projectLabel: "Evo v1",
      title: "Research practice pricing",
      estimateMin: 40,
      priority: "low",
      ...rolled(9, 2),
    }),
    // Inbox / someday
    task({
      id: "i1",
      workspaceId: "ws-ai",
      title: "Ask Irshad about empty-state copy",
      estimateMin: 15,
      bucket: "inbox",
    }),
    task({
      id: "i2",
      workspaceId: "ws-personal",
      title: "Book dentist",
      estimateMin: 10,
      bucket: "inbox",
    }),
    task({
      id: "s1",
      workspaceId: "ws-studio",
      title: "Redesign the studio reel intro",
      bucket: "someday",
    }),
  ];

  const events: CalendarEvent[] = [];
  let n = 0;
  const ev = (
    dayN: number,
    s: string,
    e: string,
    title: string,
    color: EventColor,
    kind: EventKind = "meeting",
    extra: Partial<CalendarEvent> = {},
  ) => {
    events.push({
      id: id("e", ++n),
      title,
      start: iso(at(day(dayN), s)),
      end: iso(at(day(dayN), e)),
      allDay: false,
      kind,
      color,
      protected: kind === "focus",
      focusMode: kind === "focus",
      ...extra,
    });
  };
  const evoDeep = { goalId: "g-evo" };
  // Mon
  ev(0, "09:00", "09:30", "Inbox triage", "gray", "task_block");
  ev(0, "09:30", "11:00", "Deep work: onboarding", "violet", "focus", evoDeep);
  ev(0, "12:00", "12:30", "Team sync", "blue", "meeting", {
    attendees: [
      { name: "Irshad", initials: "IR", color: "violet" },
      { name: "Najim", initials: "NJ", color: "orange" },
      { name: "Vaishnav", initials: "VK", color: "blue" },
    ],
    joinUrl: "https://meet.example.com/team-sync",
  });
  ev(0, "13:30", "14:15", "Project review (college)", "green", "meeting");
  ev(0, "15:00", "16:30", "Script Evo pre-launch post", "red", "task_block");
  // Tue
  ev(1, "08:30", "09:15", "Inbox triage", "gray", "task_block");
  ev(1, "09:30", "11:30", "Deep work: Lumid Evo", "violet", "focus", evoDeep);
  ev(1, "11:30", "12:00", "Weekly team sync", "blue", "meeting", {
    attendees: [
      { name: "Irshad", initials: "IR", color: "violet" },
      { name: "Najim", initials: "NJ", color: "orange" },
      { name: "Vaishnav", initials: "VK", color: "blue" },
    ],
    joinUrl: "https://meet.example.com/weekly",
  });
  ev(1, "12:30", "13:00", "Lunch with Najim", "orange", "personal");
  ev(1, "13:00", "13:45", "Project review (college)", "green", "meeting");
  ev(1, "14:00", "15:15", "Record founder reel", "red", "task_block");
  ev(1, "15:00", "16:30", "Script Evo pre-launch post", "red", "task_block");
  ev(1, "16:30", "17:00", "1:1 with Irshad", "blue", "meeting");
  // Wed
  ev(2, "09:00", "10:00", "Team standup", "blue", "meeting");
  ev(2, "10:15", "12:00", "Deep work: API", "violet", "focus", evoDeep);
  ev(2, "12:30", "13:00", "Design review", "blue", "meeting");
  ev(2, "13:30", "14:30", "Seminar prep", "green", "task_block");
  ev(2, "15:00", "16:00", "Admin catch-up", "gray", "task_block");
  // Thu
  ev(3, "09:00", "11:00", "Deep work: Lumid Evo", "violet", "focus", evoDeep);
  ev(3, "12:30", "13:00", "Design review", "blue", "meeting");
  ev(3, "13:00", "14:30", "Edit HeyLearn AI video", "red", "task_block");
  ev(3, "15:15", "16:15", "Weekly review", "orange", "task_block");
  // Fri
  ev(4, "08:30", "09:45", "Shoot Pulse posters", "red", "task_block");
  ev(4, "10:00", "11:00", "Inbox zero", "gray", "task_block");
  ev(4, "12:30", "13:00", "Research practice", "violet", "task_block");
  ev(4, "14:00", "16:00", "Deep work: polish", "violet", "focus", evoDeep);
  // Sat
  ev(5, "10:00", "11:30", "College seminar", "orange", "meeting");
  ev(5, "14:00", "16:00", "Family day", "orange", "personal");
  // Sun
  ev(6, "09:00", "11:30", "Rest day", "green", "personal");
  ev(6, "16:00", "16:45", "Plan next week", "gray", "task_block");
  // All-day
  events.push(
    {
      id: id("e", ++n),
      title: "Season 1 · Week 6 — Evo launch sprint",
      start: iso(day(0)),
      end: iso(day(4)),
      allDay: true,
      kind: "personal",
      color: "violet",
      protected: false,
      focusMode: false,
    },
    {
      id: id("e", ++n),
      title: "Family day",
      start: iso(day(5)),
      end: iso(day(5)),
      allDay: true,
      kind: "personal",
      color: "orange",
      protected: false,
      focusMode: false,
    },
    {
      id: id("e", ++n),
      title: "Rest day",
      start: iso(day(6)),
      end: iso(day(6)),
      allDay: true,
      kind: "personal",
      color: "green",
      protected: false,
      focusMode: false,
    },
  );
  // Past weeks: Evo blocks, two missed on Thursday afternoons → drift banner
  for (const w of [1, 2, 3]) {
    const thu = addDays(day(3), -7 * w);
    events.push({
      id: id("e", ++n),
      title: "Evo deep work",
      start: iso(at(thu, "15:00")),
      end: iso(at(thu, "17:00")),
      allDay: false,
      kind: "task_block",
      color: "violet",
      goalId: "g-evo",
      protected: false,
      focusMode: false,
      missed: w <= 2,
    });
    const tue = addDays(day(1), -7 * w);
    events.push({
      id: id("e", ++n),
      title: "Evo deep work",
      start: iso(at(tue, "09:30")),
      end: iso(at(tue, "11:30")),
      allDay: false,
      kind: "focus",
      color: "violet",
      goalId: "g-evo",
      protected: true,
      focusMode: true,
    });
  }

  const notes: Note[] = [
    {
      id: "n1",
      workspaceId: "ws-ai",
      goalId: "g-evo",
      type: "idea",
      title: "Onboarding idea: show the week first",
      titleByCoach: true,
      durationSec: 42,
      recordedOn: "iphone",
      tags: ["Irshad"],
      status: "ready",
      createdAt: iso(at(now, "10:12")),
      transcript: [
        {
          startSec: 0,
          text: "Okay, quick idea for the onboarding. Instead of asking people for all their goals up front, we show them their week first, already planned around their calendar.",
        },
        {
          startSec: 14,
          text: "Then the coach asks one question: what's the one goal that would make this season feel like a win?",
        },
        {
          startSec: 25,
          text: "And we should let them skip connecting Google until day two. Also note to self: ask Irshad about the empty state copy before Thursday.",
        },
      ],
      summary: [
        "Show a pre-planned week before asking for goals",
        "Coach asks for one “season win” goal",
        "Defer Google Calendar connect to day 2",
      ],
      extractedTasks: [
        {
          id: "x1",
          title: "Prototype “week first” onboarding",
          suggestedSlot: iso(at(addDays(now, 2), "09:30")),
          state: "pending",
        },
        { id: "x2", title: "Ask Irshad about empty-state copy", state: "pending" },
        { id: "x3", title: "Move Google connect to day 2", state: "inbox" },
      ],
    },
    {
      id: "n2",
      workspaceId: "ws-ai",
      goalId: "g-psy",
      type: "voice",
      title: "Evo pre-launch hook ideas",
      titleByCoach: true,
      durationSec: 118,
      recordedOn: "web",
      tags: ["Validation"],
      status: "ready",
      createdAt: iso(at(now, "08:40")),
      transcript: [
        {
          startSec: 0,
          text: "Three hooks for the Evo pre-launch: the week you never planned, why your to-do list lies, and what a calm Monday looks like.",
        },
      ],
      summary: ["Three hook angles for the Evo pre-launch post"],
      extractedTasks: [],
    },
    {
      id: "n3",
      workspaceId: "ws-college",
      type: "voice",
      title: "Project guide questions",
      titleByCoach: true,
      durationSec: 21,
      recordedOn: "web",
      tags: ["College"],
      status: "ready",
      createdAt: iso(at(now, "07:55")),
      transcript: [
        {
          startSec: 0,
          text: "Questions for my project guide: scope of the evaluation chapter, and whether the demo counts toward viva marks.",
        },
      ],
      summary: ["Clarify evaluation scope", "Ask if the demo counts toward viva"],
      extractedTasks: [],
    },
    {
      id: "n4",
      workspaceId: "ws-ai",
      goalId: "g-evo",
      type: "meeting",
      title: "Team sync — notes & actions",
      titleByCoach: false,
      durationSec: 724,
      recordedOn: "web",
      tags: ["Evo v1"],
      status: "ready",
      createdAt: iso(at(day(0), "12:04")),
      transcript: [
        {
          startSec: 0,
          text: "Agreed to freeze scope on the planner engine and ship onboarding next.",
        },
      ],
      summary: ["Planner engine scope frozen", "Onboarding is next"],
      extractedTasks: [],
    },
    {
      id: "n5",
      type: "text",
      title: "Book: Feel-Good Productivity, ch. 4",
      titleByCoach: false,
      body: "Energy before time. Make the task playful, build social support, and stop treating rest as a reward.",
      tags: ["Reading"],
      status: "ready",
      createdAt: iso(at(addDays(day(6), -7), "20:00")),
    },
    {
      id: "n6",
      type: "voice",
      title: "4-day work week thoughts",
      titleByCoach: true,
      durationSec: 156,
      recordedOn: "iphone",
      tags: [],
      status: "ready",
      createdAt: iso(at(addDays(day(5), -7), "18:30")),
      transcript: [
        {
          startSec: 0,
          text: "If the studio ran four days a week, the Friday slot becomes deep work and nothing else.",
        },
      ],
      summary: ["Friday becomes a deep-work-only day"],
      extractedTasks: [],
    },
  ];

  const channels: Channel[] = [
    { id: "c-li", network: "linkedin", handle: "Riyan · personal", synced: true },
    { id: "c-x", network: "x", handle: "@riyansafeekh", synced: true },
    {
      id: "c-ig-ai",
      network: "instagram",
      handle: "@lumid.ai",
      workspaceId: "ws-ai",
      synced: true,
    },
    {
      id: "c-ig-studio",
      network: "instagram",
      handle: "@lumid.studio",
      workspaceId: "ws-studio",
      synced: true,
    },
  ];
  const post = (
    p: Partial<ContentPost> & Pick<ContentPost, "id" | "channelId" | "title">,
  ): ContentPost => ({
    body: "",
    state: "draft",
    format: "text",
    ...p,
  });
  const sch = (dayN: number, t: string) => iso(at(day(dayN), t));
  const posts: ContentPost[] = [
    post({
      id: "p1",
      channelId: "c-li",
      title: "Procrastination isn't a time problem",
      state: "published",
      scheduledAt: sch(0, "08:30"),
      body: "Procrastination isn't a time problem. It's an energy problem.",
    }),
    post({
      id: "p2",
      channelId: "c-li",
      title: "What psychologists told us",
      state: "scheduled",
      scheduledAt: sch(1, "08:30"),
      sourceNoteId: "n2",
      body: "We sat with psychologists in Kozhikode. The biggest pain wasn't notes or AI. It was chasing payments and clients who quietly drop off.\n\nHere's what we're building instead 👇",
    }),
    post({
      id: "p3",
      channelId: "c-li",
      title: "Founder week in review",
      state: "draft",
      scheduledAt: sch(3, "09:00"),
      format: "image",
    }),
    post({
      id: "p4",
      channelId: "c-x",
      title: "Thread: the intention gap",
      state: "published",
      scheduledAt: sch(0, "12:00"),
      format: "thread",
    }),
    post({
      id: "p5",
      channelId: "c-x",
      title: "Evo teaser clip",
      state: "scheduled",
      scheduledAt: sch(1, "17:00"),
      format: "video",
    }),
    post({
      id: "p6",
      channelId: "c-x",
      title: "Hot take on AI wrappers",
      state: "draft",
      scheduledAt: sch(2, "12:00"),
    }),
    post({
      id: "p7",
      channelId: "c-x",
      title: "Weekend build log",
      state: "idea",
      scheduledAt: sch(4, "10:00"),
    }),
    post({
      id: "p8",
      channelId: "c-ig-ai",
      title: "Product tour reel",
      state: "scheduled",
      scheduledAt: sch(2, "18:00"),
      format: "video",
    }),
    post({
      id: "p9",
      channelId: "c-ig-ai",
      title: "Behind the scenes",
      state: "draft",
      scheduledAt: sch(5, "11:00"),
      format: "video",
    }),
    post({
      id: "p10",
      channelId: "c-ig-studio",
      title: "Poster drop: Pulse",
      state: "published",
      scheduledAt: sch(1, "19:00"),
      format: "carousel",
    }),
    post({
      id: "p11",
      channelId: "c-ig-studio",
      title: "Client reel: HeyLearn",
      state: "scheduled",
      scheduledAt: sch(3, "18:30"),
      format: "video",
    }),
    post({
      id: "p12",
      channelId: "c-ig-studio",
      title: "Studio desk tour",
      state: "idea",
      scheduledAt: sch(6, "11:00"),
      format: "video",
    }),
    post({
      id: "pi1",
      channelId: "c-li",
      title: "Our HEALTHACON 2026 story",
      state: "idea",
      body: "Win from weekly review",
    }),
    post({
      id: "pi2",
      channelId: "c-ig-studio",
      title: "HeyLearn AI reel: before/after",
      state: "idea",
      body: "Studio project",
    }),
    post({
      id: "pi3",
      channelId: "c-x",
      title: "How I split time across 2 startups",
      state: "idea",
      body: "Voice note · 1:58",
    }),
  ];

  const threads: CoachThread[] = [
    {
      id: "th1",
      title: "Plan Thursday around the clash",
      workspaceId: "ws-ai",
      updatedAt: iso(addMinutes(now, -2)),
    },
    {
      id: "th2",
      title: "Draft psychologist outreach update",
      workspaceId: "ws-ai",
      updatedAt: iso(at(now, "09:14")),
    },
    {
      id: "th3",
      title: "Studio pricing for retainers",
      workspaceId: "ws-studio",
      updatedAt: iso(at(now, "08:02")),
    },
    {
      id: "th4",
      title: "Why does Evo v1 keep slipping?",
      workspaceId: "ws-ai",
      updatedAt: iso(addDays(now, -2)),
    },
    { id: "th5", title: "Final-year project plan", updatedAt: iso(addDays(now, -3)) },
    {
      id: "th6",
      title: "Reel ideas for HeyLearn AI",
      workspaceId: "ws-studio",
      updatedAt: iso(addDays(now, -4)),
    },
  ];
  const thu = day(3);
  const messages: CoachMessage[] = [
    {
      id: "m1",
      threadId: "th1",
      role: "user",
      createdAt: iso(addMinutes(now, -5)),
      text: "Thursday is a mess. The Studio shoot clashes with the psychologist interview. Can you fix it and still protect my Evo v1 block?",
    },
    {
      id: "m2",
      threadId: "th1",
      role: "coach",
      createdAt: iso(addMinutes(now, -4)),
      toolCalls: [
        { label: "Checked 2 calendars", kind: "calendar" },
        { label: "Read HeyLearn AI thread", kind: "mail" },
        { label: "Goals", kind: "goals" },
      ],
      text: "Done. The client is free Friday at 10, so I moved the shoot there. Evo v1 keeps its best slot (9:30–11:30), and I added 30 minutes of prep before the psychologist interview.",
      proposal: {
        id: "pr1",
        title: "Thursday, proposed",
        status: "pending",
        sideEffects: ["Emails the client for you"],
        changes: [
          {
            op: "protect",
            tag: "Protected",
            after: {
              title: "Deep work: Lumid Evo",
              start: iso(at(thu, "09:30")),
              end: iso(at(thu, "11:30")),
              color: "violet",
              kind: "focus",
              protected: true,
              focusMode: true,
              goalId: "g-evo",
            },
          },
          {
            op: "create",
            tag: "New",
            after: {
              title: "Prep: interview questions",
              start: iso(at(thu, "12:30")),
              end: iso(at(thu, "13:00")),
              color: "blue",
              kind: "task_block",
            },
          },
          {
            op: "create",
            tag: "Moved",
            after: {
              title: "Psychologist interview · Kozhikode",
              start: iso(at(thu, "13:00")),
              end: iso(at(thu, "14:00")),
              color: "blue",
              kind: "meeting",
            },
          },
          {
            op: "create",
            tag: "Moved",
            after: {
              title: "Client shoot",
              start: iso(at(addDays(thu, 1), "10:00")),
              end: iso(at(addDays(thu, 1), "12:00")),
              color: "orange",
              kind: "meeting",
            },
          },
        ],
      },
    },
    {
      id: "m3",
      threadId: "th1",
      role: "user",
      createdAt: iso(addMinutes(now, -1)),
      text: "Nice. Also draft the psychologist outreach update from my notes.",
    },
  ];

  const memories: Memory[] = [
    {
      id: "mem1",
      text: "Best focus: 9–11 AM",
      source: "inferred",
      createdAt: iso(addDays(now, -20)),
    },
    {
      id: "mem2",
      text: "50% advance before kickoff",
      source: "user",
      createdAt: iso(addDays(now, -14)),
    },
    {
      id: "mem3",
      text: "Interviews > opinions",
      source: "inferred",
      createdAt: iso(addDays(now, -9)),
    },
  ];

  return {
    user: { name: "Riyan Safeekh", role: "Founder & CEO" },
    workspaces,
    season,
    goals,
    milestones,
    tasks,
    events,
    notes,
    channels,
    posts,
    threads,
    messages,
    memories,
  };
}

export const DEFAULT_SETTINGS: UserSettings = {
  name: "Riyan Safeekh",
  role: "Founder & CEO",
  timezone: "Asia/Kolkata",
  weekStartsOn: 1,
  shutdownTime: "21:00",
  workStart: "08:00",
  todo: {
    groupBy: "due",
    sortBy: "due",
    defaultFilter: "week",
    show: { date: true, priority: true, status: true, completed: true },
    carryOverUnfinished: true,
    autoBlockToday: false,
  },
  coach: { actWithoutAsking: true, maxAutoMoveMin: 30, remember: true },
  notifications: { dailyDigest: true, shutdownReminder: true, focusAlerts: true },
};
