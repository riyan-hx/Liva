import { json, requestUser, revoke, unseal } from "@/lib/google/server";

/** Revokes Liva's Google access and forgets the link. Google Calendar itself is untouched. */
export async function POST(req: Request) {
  const auth = await requestUser(req);
  if (!auth) return json({ error: "Sign in to Liva first." }, 401);
  const row = await auth.sb
    .from("google_accounts")
    .select("refresh_token")
    .eq("user_id", auth.user.id)
    .maybeSingle();
  const refresh = row.data ? unseal(row.data.refresh_token as string) : null;
  if (refresh) await revoke(refresh);
  await auth.sb.from("google_accounts").delete().eq("user_id", auth.user.id);
  return json({ ok: true });
}
