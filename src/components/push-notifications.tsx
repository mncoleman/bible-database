"use client";

import { CheckRow } from "@/components/check-row";
import { usePush } from "@/hooks/use-push";

/** The switch for notifications on this device. */
export function PushNotifications() {
  const { state, ready, busy, turn } = usePush();
  if (!state) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (state === "install") {
    return (
      <p className="text-sm">
        On an iPhone or iPad, add Bible Tracker to the Home Screen first: in Safari, tap Share, then Add to Home Screen.
        Open it from there and come back to this page.
      </p>
    );
  }
  if (state === "unsupported") {
    return <p className="text-sm">This browser can&apos;t show notifications. Try Safari or Chrome.</p>;
  }
  if (state === "blocked") {
    return (
      <p className="text-sm">
        Notifications from this site are blocked. Allow them in this device&apos;s settings, then reload the page.
      </p>
    );
  }
  return (
    <CheckRow
      on={state === "on"}
      onChange={(on) => ready && !busy && turn(on)}
      label={busy ? "One moment…" : "Get notifications on this device"}
    />
  );
}
