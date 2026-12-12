import {
  exchangeCode,
  expiresAt,
  json,
  primaryEmail,
  requestUser,
  seal,
  serverConfigured,
  validReturnUrl,
} from "@/lib/google/server";

/** Finishes "Connect Google Calendar": swaps Google's one-time code for tokens and stores the link. */
export async function POST(req: Request) {
  if (!serverConfigured())
    return json({ error: "Google Calendar isn't set up on this server yet." }, 501);
  const auth = await requestUser(req);
  if (!auth) return json({ error: "Sign in to Liva first." }, 401);

  const body = (await req.json().catch(() => ({}))) as { code?: unknown; redirectUri?: unknown };
  if (typeof body.code !== "string" || !validReturnUrl(req, body.redirectUri))
    return json({ error: "Invalid request." }, 400);

  const t = await exchangeCode(body.code, body.redirectUri);
  if (!t.access_token)
    return json(
      { error: t.error_description ?? "Google didn't accept the sign-in. Try again." },
      400,
    );

  const email = (await primaryEmail(t.access_token)) ?? "Google account";
  const existing = await auth.sb
    .from("google_accounts")
    .select("refresh_token")
    .eq("user_id", auth.user.id)
    .maybeSingle();
  const sealed = t.refresh_token ? seal(t.refresh_token) : existing.data?.refresh_token;
  if (!sealed)
    return json(
      {
        error:
          "Google didn't give Liva lasting access. Remove Liva at myaccount.google.com/permissions and connect again.",
      },
      400,
    );

  const saved = await auth.sb.from("google_accounts").upsert(
    {
      user_id: auth.user.id,
      email,
      refresh_token: sealed,
      scope: t.scope ?? "",
      connected_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (saved.error) return json({ error: "Couldn't save the connection." }, 500);

  return json({ accessToken: t.access_token, expiresAt: expiresAt(t), email });
}
