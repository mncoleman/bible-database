import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { NOTIFY_KINDS, wants, type Channel, type NotifyKind, type NotifyPrefs } from "@/lib/notify-prefs";
import { rateLimit } from "@/lib/rate-limit";
import { setReminder } from "@/lib/reminders";

export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** One switch at a time, so two quick taps can't undo each other. */
const save = async (userId: string, channel: Channel, kind: NotifyKind, on: boolean) => {
  const { rows } = await db.query<{ prefs: NotifyPrefs; reminder: string | null }>(
    `insert into user_settings (user_id, notify_prefs) values ($1, jsonb_build_object($2::text, jsonb_build_object($3::text, $4::boolean)))
     on conflict (user_id) do update set notify_prefs =
       coalesce(user_settings.notify_prefs, '{}') ||
       jsonb_build_object($2::text, coalesce(user_settings.notify_prefs -> $2::text, '{}') || jsonb_build_object($3::text, $4::boolean))
     returning notify_prefs as prefs, reminder_time as reminder`,
    [userId, channel, kind, on]
  );
  return rows[0];
};

/** Turns one kind of notification on or off for the app or Telegram, or sets
 *  when the daily reading is sent. */
export async function PUT(request: Request) {
  const user = await getSessionUser();
  if (!user) return bad("unauthenticated", 401);
  if (!rateLimit(`notify-prefs:${user.id}`, 200, 3600_000)) return bad("That's a lot at once. Please try again later.", 429);
  const body = (await request.json().catch(() => null)) as { channel?: unknown; kind?: unknown; on?: unknown; time?: unknown } | null;
  if (body?.time !== undefined) {
    if (typeof body.time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.time)) return bad("Choose a time.");
    await setReminder(user.id, body.time);
    return NextResponse.json({ ok: true });
  }
  const channel = body?.channel;
  const kind = NOTIFY_KINDS.find((k) => k.id === body?.kind)?.id;
  const on = body?.on;
  if ((channel !== "app" && channel !== "telegram") || !kind || typeof on !== "boolean") return bad("Invalid request");

  let now = await save(user.id, channel, kind, on);
  if (kind === "reading") {
    const other: Channel = channel === "app" ? "telegram" : "app";
    if (on && !now.reminder) {
      // The first one sets the time. The other place wasn't asked for.
      now = await save(user.id, other, kind, false);
      await setReminder(user.id, "07:00");
    } else if (!on && !wants(now.prefs, other, kind)) {
      await setReminder(user.id, null);
    }
  }
  return NextResponse.json({ ok: true });
}
