import { askGemini, GeminiError, geminiConfigured, type Turn } from "@/lib/ai/gemini";
import { json, requestUser } from "@/lib/google/server";

const supabaseOn = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
const isLocal = (req: Request) =>
  /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.get("host") ?? "");

/** Signed-in users only (or anyone on this computer when Liva runs without accounts). */
async function allowed(req: Request) {
  if (supabaseOn()) return Boolean(await requestUser(req));
  return isLocal(req);
}

/** Is the AI coach available? */
export async function GET(req: Request) {
  if (!geminiConfigured()) return json({ ai: false, reason: "not_configured" });
  return json({ ai: await allowed(req) });
}

/** One coach turn. Body: { snapshot, turns }. Returns { reply, planTitle?, actions? }. */
export async function POST(req: Request) {
  if (!geminiConfigured()) return json({ error: "not_configured" }, 501);
  if (!(await allowed(req))) return json({ error: "Sign in to Liva first." }, 401);
  const body = (await req.json().catch(() => null)) as {
    snapshot?: unknown;
    turns?: unknown;
  } | null;
  const snapshot = typeof body?.snapshot === "string" ? body.snapshot.slice(0, 60_000) : "";
  const turns = (Array.isArray(body?.turns) ? body.turns : [])
    .filter(
      (t): t is Turn =>
        !!t &&
        typeof t === "object" &&
        (t.role === "user" || t.role === "coach") &&
        typeof t.text === "string",
    )
    .slice(-16)
    .map((t) => ({ role: t.role, text: t.text.slice(0, 4000) }));
  while (turns.length && turns[0].role !== "user") turns.shift();
  if (!turns.length) return json({ error: "Nothing to answer." }, 400);

  try {
    const out = await askGemini(snapshot, turns, AbortSignal.timeout(45_000));
    return json(out);
  } catch (e) {
    if (e instanceof GeminiError && e.status === 429)
      return json({ error: "Coach has hit today's free limit — try again later." }, 429);
    if (e instanceof GeminiError && (e.status === 503 || e.status === 500))
      return json({ error: "Gemini is busy right now — try again in a minute." }, 503);
    console.error("[coach]", e instanceof Error ? e.message : e);
    return json({ error: "Coach couldn't reach Gemini." }, 502);
  }
}
