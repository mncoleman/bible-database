/** What can be sent, and where. The app means messages while it's open and
 *  notifications on the devices that have them on. */
export const NOTIFY_KINDS = [
  { id: "reading", name: "Daily reading" },
  { id: "request", name: "Friend requests" },
  { id: "accepted", name: "New friends" },
  { id: "joined", name: "Joined your group" },
  { id: "reply", name: "Feedback replies" },
] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number]["id"];
export type Channel = "app" | "telegram";
/** Only what someone changed. */
export type NotifyPrefs = Partial<Record<Channel, Partial<Record<NotifyKind, boolean>>>>;

/** Everything is on until it's turned off, except the daily reading in the app:
 *  people who asked for it on Telegram didn't ask for a second one. */
export const wants = (prefs: NotifyPrefs | null | undefined, channel: Channel, kind: NotifyKind): boolean =>
  prefs?.[channel]?.[kind] ?? !(channel === "app" && kind === "reading");
