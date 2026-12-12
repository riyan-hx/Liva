# Google Calendar connection

Liva reads the events from your Google calendars and writes back what you plan in Liva.

- **Into Liva:** events from every calendar you have ticked in Google Calendar, from two weeks ago to three months ahead. Liva refreshes every 5 minutes, when you come back to the tab, and when you click **Sync now**.
- **Back to Google:** moving, resizing or renaming an event updates it in Google. Events you create in Liva (including task time blocks) go to your primary Google calendar. Deleting an event in Liva deletes it in Google, and **Undo** puts it back.
- **Never written to Google:** events on calendars you can only view, or invites someone else organises (they show as "view only"). Bulk changes such as Start fresh, Reset demo data or signing out don't touch Google either.
- **Storage:** Google's events are not copied into Liva's database. The only thing stored is an encrypted Google refresh token, kept in the `google_accounts` table and readable only by your own account.

## One-time setup (about 10 minutes)

### 1. Create the Google credentials

In [Google Cloud Console](https://console.cloud.google.com/):

1. **Create a project**, for example "Liva".
2. **APIs & Services → Library →** search for **Google Calendar API**, then click **Enable**.
3. **APIs & Services → OAuth consent screen** (on newer consoles: **Google Auth Platform → Branding / Audience / Data access**):
   - User type: **External**.
   - App name **Liva**, plus your support email.
   - Scopes / Data access: add `.../auth/calendar.events` and `.../auth/calendar.calendarlist.readonly`.
   - Test users: add the Google account whose calendar you'll connect.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID:**
   - Application type: **Web application**.
   - **Authorised JavaScript origins:** `http://localhost:3000`
   - **Authorised redirect URIs:** `http://localhost:3000/oauth/google`
   - When you deploy, add your real domain to both lists, for example `https://liva.example.com` and `https://liva.example.com/oauth/google`.
5. Copy the **Client ID** and **Client secret**.

### 2. Add them to `.env.local`

```
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<the client id>
GOOGLE_CLIENT_SECRET=<the client secret>
```

Restart `pnpm dev`. The secret is only used by the server, never sent to the browser, and `.env*` files are git-ignored.

### 3. Connect

Go to **Settings → Integrations → Google Calendar → Connect** (or use the onboarding step). Pick your account and allow access, and you'll land back in Liva with your events. The sample events are removed at that point.

## Good to know

- **"Testing" mode expires access after 7 days.** While the consent screen is in Testing, Google ends the access every 7 days and Liva shows **Reconnect**. To stop that, open the consent screen / Audience page and click **Publish app**. For personal use you don't need Google's review: you'll see a "Google hasn't verified this app" warning once, then choose _Advanced → Go to Liva_.
- **One Google account per Liva account.** To change it, Disconnect and Connect again.
- **Disconnect** removes Liva's access at Google and takes Google's events out of Liva. Nothing is deleted in Google Calendar.
- **Moving an event and getting "Couldn't update … in Google Calendar"** means Liva reloads Google's version, so the two never drift apart.

## Where the code is

| Piece                                            | File                                                                         |
| ------------------------------------------------ | ---------------------------------------------------------------------------- |
| Token exchange / refresh / revoke (server)       | `app/api/google/{connect,token,disconnect}/route.ts`, `lib/google/server.ts` |
| Return page after Google's permission screen     | `app/oauth/google/page.tsx`                                                  |
| Connection state, connect / disconnect (browser) | `lib/google/auth.ts`                                                         |
| Pull + write-back engine                         | `lib/google/sync.ts`                                                         |
| Google ↔ Liva event conversion                   | `lib/google/calendar.ts`                                                     |
| Database table                                   | `google_accounts` (RLS: own row only)                                        |
