"use client";

import { format } from "date-fns";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { beginGoogleConnect, disconnectGoogle, useGoogle } from "@/lib/google/auth";
import { googleConfigured } from "@/lib/google/config";
import { refreshGoogle } from "@/lib/google/sync";
import { useAuth } from "@/lib/supabase/auth";

/** The real Google Calendar connection: status, account, last sync and the actions. */
export function GoogleCalendarConnect({
  returnTo,
  compact,
}: {
  returnTo: string;
  compact?: boolean;
}) {
  const g = useGoogle();
  const auth = useAuth((s) => s.status);
  const [busy, setBusy] = useState(false);
  const connected = g.status === "connected";

  let sub: string;
  if (!googleConfigured)
    sub = "Not set up yet — add the Google client keys (see docs/GOOGLE-CALENDAR.md).";
  else if (auth === "local") sub = "Sign in with your email to connect Google Calendar.";
  else if (g.status === "checking") sub = "Checking your connection…";
  else if (g.status === "expired")
    sub = `Google stopped Liva's access${g.email ? ` for ${g.email}` : ""}. Reconnect to keep syncing.`;
  else if (connected)
    sub = g.error
      ? g.error
      : `${g.email ?? "Connected"} · ${
          g.syncing
            ? "syncing…"
            : g.lastSyncAt
              ? `synced at ${format(g.lastSyncAt, "h:mm a")}`
              : "connecting…"
        }`;
  else sub = "Your events show in Liva, and what you plan in Liva goes to Google.";

  const canConnect = googleConfigured && auth === "signed-in";

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl px-4 py-4",
        connected ? "bg-green-tint" : g.status === "expired" ? "bg-orange-tint" : "bg-canvas",
        compact && "py-3",
      )}
    >
      <Icon name="calendar" size={20} />
      <div className="min-w-0 flex-1">
        <div className="text-label font-medium">Google Calendar</div>
        <div className="text-caption text-fg-secondary">{sub}</div>
      </div>
      {connected ? (
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            pill
            disabled={g.syncing}
            onClick={() => void refreshGoogle()}
          >
            Sync now
          </Button>
          <Button
            variant="secondary"
            size="sm"
            pill
            disabled={busy}
            onClick={async () => {
              if (
                !window.confirm(
                  "Disconnect Google Calendar? Its events leave Liva but stay in Google Calendar.",
                )
              )
                return;
              setBusy(true);
              await disconnectGoogle();
              setBusy(false);
            }}
          >
            {busy ? "Disconnecting…" : "Disconnect"}
          </Button>
        </div>
      ) : (
        <Button
          variant="inverse"
          size="sm"
          pill
          className="shrink-0"
          disabled={!canConnect || g.status === "checking"}
          onClick={() => beginGoogleConnect(returnTo)}
        >
          {g.status === "expired" ? "Reconnect" : "Connect"}
        </Button>
      )}
    </div>
  );
}
