import "server-only";
import { db } from "@/lib/db";
import { buildPlan, dayRuns, minutesText, storedConfig, readChapters, runText, toIso } from "@/lib/plan/plan";
import { loadPlans } from "@/lib/plan/store";
import { wants, type NotifyPrefs } from "@/lib/notify-prefs";
import { push } from "@/lib/push";
import { message } from "@/lib/telegram-user";
import { zonedNow } from "@/lib/workflows/messages";

/** How late one may still go out, e.g. after a restart. */
const GRACE_MINUTES = 180;

const localNow = (timezone: string | null, now: Date) => zonedNow(timezone ?? "America/Denver", now);
const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** Sets the time, or turns the reminder off with null. A time that has already
 *  passed starts tomorrow. */
export async function setReminder(userId: string, time: string | null) {
  const { rows } = await db.query<{ timezone: string | null }>("select timezone from user_settings where user_id = $1", [userId]);
  const { day, minutes } = localNow(rows[0]?.timezone ?? null, new Date());
  await db.query(
    `insert into user_settings (user_id, reminder_time, reminder_sent) values ($1, $2, $3)
     on conflict (user_id) do update set reminder_time = excluded.reminder_time, reminder_sent = excluded.reminder_sent`,
    [userId, time, time && minutesOf(time) <= minutes ? toIso(day) : null]
  );
}

type Row = { user_id: string; time: string; sent: string | null; timezone: string | null; telegram: boolean; prefs: NotifyPrefs | null };

/** Sends today's reading to everyone whose time has come. */
export async function sendReminders(now = new Date()) {
  const { rows } = await db.query<Row>(
    `select user_id, reminder_time as time, reminder_sent as sent, timezone, telegram_notify as telegram, to_jsonb(s) -> 'notify_prefs' as prefs
     from user_settings s where reminder_time is not null`
  );
  const due = rows.flatMap((r) => {
    const app = wants(r.prefs, "app", "reading");
    const telegram = r.telegram && wants(r.prefs, "telegram", "reading");
    if (!app && !telegram) return [];
    const { day, minutes } = localNow(r.timezone, now);
    const late = minutes - minutesOf(r.time);
    return late >= 0 && late <= GRACE_MINUTES && (!r.sent || r.sent < toIso(day)) ? [{ ...r, day, app, telegram }] : [];
  });
  if (!due.length) return;
  await loadPlans();
  for (const r of due) {
    // Claimed first, so the two copies of the app can't both send it.
    const { rowCount } = await db.query(
      "update user_settings set reminder_sent = $2 where user_id = $1 and (reminder_sent is null or reminder_sent < $2)",
      [r.user_id, toIso(r.day)]
    );
    if (!rowCount) continue;
    try {
      const text = await readingFor(r.user_id, r.day);
      if (!text) continue;
      // One failing doesn't stop the other.
      const sent = await Promise.allSettled([
        r.app && push(r.user_id, text, "/today"),
        r.telegram && message(r.user_id, text, { text: "Start reading", path: "/today" }),
      ]);
      for (const s of sent) if (s.status === "rejected") console.error("[reminders]", s.reason instanceof Error ? s.reason.message : s.reason);
    } catch (e) {
      console.error("[reminders]", e instanceof Error ? e.message : e);
    }
  }
}

/** Today's reading in a line, or null when there's nothing left to read. */
async function readingFor(userId: string, today: number): Promise<string | null> {
  const { rows } = await db.query<{ config: unknown }>("select config from reading_plans where user_id = $1", [userId]);
  const config = storedConfig(rows[0]?.config);
  const day = config && buildPlan(config).days.find((d) => d.d === today);
  if (!day) return null;
  const { rows: entries } = await db.query<{ date: string; start_verse_id: number; end_verse_id: number }>(
    "select date, start_verse_id, end_verse_id from log_entries where user_id = $1",
    [userId]
  );
  const read = readChapters(config, entries);
  const runs = dayRuns(day);
  if (!runs.length || [...day.ch, ...day.extra].every((x) => read.has(x))) return null;
  const minutes = minutesText(day.words);
  return `Today's reading: ${runs.map(runText).join(", ")}${minutes ? ` (${minutes})` : ""}`;
}
