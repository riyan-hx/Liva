import type { MemoryKind } from "../types";

/** Bump when the defaults change so existing accounts get the new items once. */
export const COACH_DEFAULTS_VERSION = 2;

/** What Liva's Coach knows about its owner out of the box. Everything here is editable. */
export const DEFAULT_ABOUT = `I'm Riyan Safeekh, founder & CEO, based in Kerala, India (IST).

Work
- LUMID AI: I'm building Lumid Evo, an AI product shaped by interviews with psychologists (goal: validate with 15 of them). We're in Season 1, in an Evo launch sprint. Themes I care about: procrastination isn't a time problem, the "intention gap".
- LUMID Studio: my creative studio. We make reels, posters, brochures and social content for clients like PlaneX, HeyLearn AI (incl. Malayalam captions) and Pulse, mostly on retainers, with 50% advance before kickoff.
- College: I'm a final-year student with a final-year project and seminar work.
- Liva: I'm building this app to run my own days, designed in Figma with an Apple-like, polished feel, and I plan to put it on my domain lumidliva.app.
- Team: Irshad, Najim and Vaishnav.

Content
- I post on LinkedIn (personal), X (@riyansafeekh) and Instagram (@lumid.ai, @lumid.studio): founder lessons, build logs, behind the scenes, product reels, client work.
- I make talking-head reels and edit video (DaVinci Resolve).

How I work
- My day runs 8:00–21:00; best focus is 9–11 AM. Sundays are for rest and family.
- I move fast and juggle many things at once, often adding new ideas mid-task.
- I'm cost-conscious: I prefer free tools and plans, and avoid paying for extras I can do without.
- Tools: Google Calendar, Figma, ChatGPT Go and Google AI Pro.

Honestly, I fight procrastination and lazy, low-energy spells. I need a coach who notices when things slip, keeps me realistic about how much I take on, and helps me start.`;

/** The first version, so an untouched copy can be upgraded in place. */
export const PREVIOUS_ABOUTS = [
  `I'm Riyan Safeekh, founder & CEO, based in Kerala, India (IST).

I run two companies at the same time:
- LUMID AI: building Lumid Evo, an AI product shaped by talking to psychologists (validating it with 15 of them).
- LUMID Studio: a creative studio making social media content, reels and posters for clients like PlaneX, HeyLearn AI and Pulse, mostly on retainers.

I'm also a final-year college student (final-year project, seminar work), and I'm building Liva, this app, to run my own days. I work with Irshad, Najim and Vaishnav.

My day runs 8:00–21:00. Honestly, I fight procrastination and lazy, low-energy spells, so I need a coach who notices when things slip, keeps me realistic, and helps me start.`,
];

/** `v` = the defaults version an item first shipped in (1 when missing). */
export const DEFAULT_MEMORIES: { text: string; kind: MemoryKind; v?: number }[] = [
  // who he is
  {
    text: "Founder & CEO of LUMID AI and LUMID Studio, and a final-year college student",
    kind: "fact",
  },
  { text: "Lives in Kerala, India (IST)", kind: "fact" },
  {
    text: "Building Lumid Evo at LUMID AI, validated through psychologist interviews",
    kind: "fact",
  },
  { text: "Current focus: Season 1 Evo launch sprint", kind: "fact", v: 2 },
  {
    text: "LUMID Studio makes reels, posters and social content for clients on retainers",
    kind: "fact",
  },
  { text: "Studio clients include PlaneX, HeyLearn AI and Pulse", kind: "fact", v: 2 },
  { text: "Works with Irshad, Najim and Vaishnav", kind: "fact" },
  { text: "Building Liva for himself and wants it polished and simple", kind: "fact" },
  { text: "Owns the domain lumidliva.app for Liva", kind: "fact", v: 2 },
  {
    text: "Posts on LinkedIn, X (@riyansafeekh) and Instagram (@lumid.ai, @lumid.studio)",
    kind: "fact",
    v: 2,
  },
  { text: "Makes talking-head reels and edits video in DaVinci Resolve", kind: "fact", v: 2 },
  {
    text: "Designs in Figma; uses Google Calendar, ChatGPT Go and Google AI Pro",
    kind: "fact",
    v: 2,
  },
  // struggles
  { text: "Procrastinates, especially on big or vague tasks", kind: "struggle" },
  { text: "Has lazy, low-energy spells; a tiny first step helps him start", kind: "struggle" },
  {
    text: "Juggles two companies and college, so he overcommits and switches context often",
    kind: "struggle",
  },
  {
    text: "Starts new ideas mid-task, which can leave things half-finished",
    kind: "struggle",
    v: 2,
  },
  // strengths
  { text: "Moves fast and ships a lot once he gets going", kind: "strength" },
  { text: "Trusts evidence: talks to real users before deciding", kind: "strength" },
  { text: "Has a strong eye for design and polish", kind: "strength", v: 2 },
  { text: "Turns his work into content (build logs, founder lessons)", kind: "strength", v: 2 },
  // preferences
  { text: "Likes short, direct answers and things that just work", kind: "preference" },
  { text: "Keeps Sundays for rest and family", kind: "preference" },
  { text: "Cost-conscious: prefers free tools and plans", kind: "preference", v: 2 },
];

/** The demo memories that shipped before memories had kinds. */
export const SEED_MEMORY_KINDS: Record<string, MemoryKind> = {
  mem1: "preference", // Best focus: 9–11 AM
  mem2: "fact", // 50% advance before kickoff
  mem3: "strength", // Interviews > opinions
};
