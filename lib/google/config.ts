/** Shared by browser and server. The client id is public; the secret lives only on the server. */
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
export const googleConfigured = GOOGLE_CLIENT_ID.length > 0;

export const GOOGLE_SCOPES = [
  // create / move / delete events on calendars you can edit
  "https://www.googleapis.com/auth/calendar.events",
  // which calendars you have (and their colours / names)
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
];

/** Google sends you back here after the permission screen. Register it in Google Cloud. */
export const OAUTH_RETURN_PATH = "/oauth/google";
