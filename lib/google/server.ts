import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { GOOGLE_CLIENT_ID, OAUTH_RETURN_PATH } from "./config";

/**
 * Server-only helpers for the Google Calendar connection.
 * The long-lived Google refresh token is encrypted with a key derived from the client
 * secret before it is stored, so the database row is useless without this server.
 */

const SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const serverConfigured = () => Boolean(GOOGLE_CLIENT_ID && SECRET && SB_URL && SB_KEY);

export const json = (body: unknown, status = 200) => Response.json(body, { status });

const key = () => createHash("sha256").update(`liva-google-token:${SECRET}`).digest();

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv, c.getAuthTag(), enc]
    .map((p) => (typeof p === "string" ? p : p.toString("base64url")))
    .join(".");
}

export function unseal(sealed: string): string | null {
  try {
    const [v, iv, tag, enc] = sealed.split(".");
    if (v !== "v1") return null;
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(enc, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null; // secret rotated or row tampered with → the user reconnects
  }
}

/** The signed-in Liva user making this request, with a database client acting as them (RLS applies). */
export async function requestUser(
  req: Request,
): Promise<{ sb: SupabaseClient; user: User } | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const sb = createClient(SB_URL, SB_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return null;
  return { sb, user: data.user };
}

/** Only accept our own return page on the host the request came to. */
export function validReturnUrl(req: Request, redirectUri: unknown): redirectUri is string {
  if (typeof redirectUri !== "string") return false;
  try {
    const u = new URL(redirectUri);
    return u.host === req.headers.get("host") && u.pathname === OAUTH_RETURN_PATH && !u.search;
  } catch {
    return false;
  }
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

async function tokenCall(params: Record<string, string>): Promise<TokenResponse> {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, client_secret: SECRET, ...params }),
  });
  return (await r.json().catch(() => ({ error: "bad_response" }))) as TokenResponse;
}

export const exchangeCode = (code: string, redirectUri: string) =>
  tokenCall({ code, redirect_uri: redirectUri, grant_type: "authorization_code" });

export const refreshAccess = (refreshToken: string) =>
  tokenCall({ refresh_token: refreshToken, grant_type: "refresh_token" });

export async function revoke(token: string) {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
    method: "POST",
  }).catch(() => {});
}

/** The Google account's address = the id of its primary calendar. */
export async function primaryEmail(accessToken: string): Promise<string | null> {
  const r = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList/primary", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!r.ok) return null;
  const j = (await r.json()) as { id?: string };
  return j.id ?? null;
}

export const expiresAt = (t: TokenResponse) => Date.now() + (t.expires_in ?? 3600) * 1000;
