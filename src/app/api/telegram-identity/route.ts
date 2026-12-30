import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/server";
import { rateLimit } from "@/lib/rate-limit";
import { setReminder } from "@/lib/reminders";
import { setNotify, turnOnNotifications } from "@/lib/telegram-user";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }
  const { rows } = await db.query(
    `select t.*, coalesce(s.telegram_notify, false) as notify, s.reminder_time as reminder
     from telegram_identities t left join user_settings s on s.user_id = t.user_id where t.user_id = $1`,
    [user.id]
  );
  return NextResponse.json(rows[0] ?? null);
}

/** Turns notifications from Bible Bot on or off, or sets the daily reminder. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  if (!rateLimit(`telegram-notify:${user.id}`, 20, 3600_000)) {
    return NextResponse.json({ error: "That's a lot at once. Please try again later." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { notify?: unknown; reminder?: unknown } | null;
  if (body?.reminder !== undefined) {
    const time = body.reminder;
    if (time !== null && !(typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time))) {
      return NextResponse.json({ error: "Choose a time." }, { status: 400 });
    }
    await setReminder(user.id, time);
    // This is the Telegram one, so it's wanted there again.
    if (time) await db.query(`update user_settings set notify_prefs = notify_prefs #- '{telegram,reading}' where user_id = $1 and notify_prefs is not null`, [user.id]).catch(() => {});
    return NextResponse.json({ reminder: time });
  }
  try {
    if (body?.notify !== true) {
      await setNotify(user.id, false);
      return NextResponse.json({ on: false });
    }
    const result = await turnOnNotifications(user.id);
    return result.on || result.start
      ? NextResponse.json(result)
      : NextResponse.json({ error: "Sign in with Telegram once more, then try again." }, { status: 400 });
  } catch (e) {
    console.error("[telegram notify]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Telegram didn't answer. Please try again." }, { status: 502 });
  }
}
