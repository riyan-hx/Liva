import {
  expiresAt,
  json,
  refreshAccess,
  requestUser,
  serverConfigured,
  unseal,
} from "@/lib/google/server";

/** A fresh, short-lived Google access token for the signed-in user (404 when not connected). */
export async function POST(req: Request) {
  if (!serverConfigured()) return json({ error: "not_configured" }, 501);
  const auth = await requestUser(req);
  if (!auth) return json({ error: "Sign in to Liva first." }, 401);

  const row = await auth.sb
    .from("google_accounts")
    .select("email, refresh_token")
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (row.error) return json({ error: "Couldn't read the connection." }, 500);
  if (!row.data) return json({ error: "not_connected" }, 404);

  const refresh = unseal(row.data.refresh_token as string);
  const t = refresh ? await refreshAccess(refresh) : { error: "invalid_grant" };
  if (!("access_token" in t) || !t.access_token) {
    if (t.error === "invalid_grant") {
      // access was revoked or expired: forget it so the app offers "Reconnect"
      await auth.sb.from("google_accounts").delete().eq("user_id", auth.user.id);
      return json({ error: "expired", reconnect: true, email: row.data.email }, 410);
    }
    return json({ error: "Google is unreachable right now." }, 502);
  }
  return json({ accessToken: t.access_token, expiresAt: expiresAt(t), email: row.data.email });
}
