import "server-only";
import { db } from "@/lib/db";
import { wants, type NotifyKind, type NotifyPrefs } from "@/lib/notify-prefs";
import { push } from "@/lib/push";
import { siteOrigin } from "@/lib/site";
import { announce } from "@/lib/live";
import { botCall, escapeHtml } from "@/lib/telegram-bot";

/** Bible Bot can only write to people who pressed Start and haven't blocked it. */
const cantWrite = (e: unknown) =>
  e instanceof Error && /can't initiate|chat not found|blocked by the user|user is deactivated|PEER_ID_INVALID/i.test(e.message);

/** `inApp` opens the page inside Telegram and signs them in there. A plain link
 *  would open a browser that may not know them. */
type Button = { text: string; path: string; inApp?: boolean };

const send = (chat: string, text: string, button?: Button) =>
  botCall("sendMessage", {
    chat_id: chat,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(button && { reply_markup: { inline_keyboard: [[{ text: button.text, ...(button.inApp ? { web_app: { url: `${siteOrigin()}${button.path}` } } : { url: `${siteOrigin()}${button.path}` }) }]] } }),
  });

/** What they chose to get. Read this way so it also works before the column is added. */
export const notifyPrefs = async (userId: string) =>
  (await db.query<{ prefs: NotifyPrefs | null }>("select to_jsonb(s) -> 'notify_prefs' as prefs from user_settings s where user_id = $1", [userId])).rows[0]?.prefs ?? null;

/** Sends a notification: to the app if it's open, and to Telegram and their
 *  devices where they turned that on, if they want that kind there. Runs in the background and never fails the thing that caused it.
 *  `text` is plain, not HTML. */
export function tell(userId: string, kind: NotifyKind, text: string, button: { text: string; path: string }) {
  announce(userId);
  void notifyPrefs(userId)
    .then((prefs) => {
      if (wants(prefs, "app", kind)) void push(userId, text, button.path).catch((e) => console.error("[push]", e instanceof Error ? e.message : e));
      if (wants(prefs, "telegram", kind)) void message(userId, text, button).catch((e) => console.error("[telegram notify]", e instanceof Error ? e.message : e));
    })
    .catch((e) => console.error("[notify]", e instanceof Error ? e.message : e));
}

/** Writes to them through Bible Bot, if they turned that on. */
export async function message(userId: string, text: string, button: { text: string; path: string }) {
  const { rows } = await db.query<{ chat: string }>(
    `select t.chat_user_id as chat from telegram_identities t join user_settings s on s.user_id = t.user_id
     where t.user_id = $1 and s.telegram_notify and t.chat_user_id is not null`,
    [userId]
  );
  if (!rows[0]) return;
  try {
    await send(rows[0].chat, escapeHtml(text), button);
  } catch (e) {
    if (!cantWrite(e)) throw e;
    // They blocked the bot, so the switch in Settings should say off.
    await db.query("update user_settings set telegram_notify = false where user_id = $1", [userId]);
  }
}

let botName: string | null = null;

/** Turns notifications on once a message really gets through. Until they press
 *  Start in Telegram it can't, and `start` is where to do that. */
export async function turnOnNotifications(userId: string): Promise<{ on: boolean; start?: string }> {
  const { rows } = await db.query<{ chat: string | null }>(
    "select chat_user_id as chat from telegram_identities where user_id = $1",
    [userId]
  );
  if (!rows[0]?.chat) return { on: false };
  try {
    await send(rows[0].chat, "Notifications have started. Tap Continue to go back to Bible Tracker.\n\nSend /stop to turn them off.", { text: "Continue", path: "/today", inApp: true });
  } catch (e) {
    if (!cantWrite(e)) throw e;
    botName ??= (await botCall<{ username: string }>("getMe", {})).username;
    return { on: false, start: `https://t.me/${botName}?start=notifications` };
  }
  await setNotify(userId, true);
  return { on: true };
}

export const setNotify = (userId: string, on: boolean) =>
  db.query(
    `insert into user_settings (user_id, telegram_notify) values ($1, $2)
     on conflict (user_id) do update set telegram_notify = excluded.telegram_notify`,
    [userId, on]
  );

/** Someone wrote to Bible Bot in a private chat. */
export async function answerBotChat(from: { id: number; username?: string }, text: string) {
  const chat = String(from.id);
  const command = /^\/(start|stop)(?:\s+(\S+))?\s*$/.exec(text);
  if (!command) return;
  const { rows } = await db.query<{ user_id: string }>(
    "update telegram_identities set telegram_username = $2 where chat_user_id = $1 returning user_id",
    [chat, from.username ?? null]
  );
  const settings = { text: "Open Settings", path: "/settings#notifications" };
  if (!rows[0]) {
    await send(chat, "This Telegram account isn't linked to Bible Tracker yet. Link it in Settings, under Account.", { text: "Open Settings", path: "/settings" });
  } else if (command[1] === "stop") {
    await setNotify(rows[0].user_id, false);
    await send(chat, "Notifications are off. You can turn them back on in Settings, under Notifications.", settings);
  } else if (command[2] === "notifications") {
    await turnOnNotifications(rows[0].user_id);
  } else {
    await send(chat, "This bot sends Bible Tracker notifications. Turn them on in Settings, under Notifications.", settings);
  }
}

const DAY = 24 * 3600_000;
const checked = new Map<string, number>();

/** People change their Telegram username, and someone else can pick up the old
 *  one, so it's looked up again now and then. Keeps the old one if Telegram
 *  can't say. */
export async function refreshTelegramUsername(userId: string): Promise<string | null> {
  const { rows } = await db.query<{ chat: string | null; username: string | null }>(
    "select chat_user_id as chat, telegram_username as username from telegram_identities where user_id = $1",
    [userId]
  );
  const group = process.env.TELEGRAM_GROUP_ID;
  if (!rows[0]?.chat || !group) return rows[0]?.username ?? null;
  checked.set(userId, Date.now());
  try {
    const { user } = await botCall<{ user?: { username?: string } }>("getChatMember", {
      chat_id: group,
      user_id: Number(rows[0].chat),
    });
    if (!user) return rows[0].username;
    const now = user.username ?? null;
    if (now !== rows[0].username) {
      await db.query("update telegram_identities set telegram_username = $2 where user_id = $1", [userId, now]);
    }
    return now;
  } catch {
    return rows[0].username;
  }
}

/** Looks up these people's usernames in the background, each at most daily. */
export function keepUsernamesFresh(userIds: string[]) {
  const due = userIds.filter((id) => Date.now() - (checked.get(id) ?? 0) > DAY);
  if (!due.length) return;
  // Claimed now, so other requests don't start the same lookups.
  due.forEach((id) => checked.set(id, Date.now()));
  void (async () => {
    for (const id of due) await refreshTelegramUsername(id);
  })().catch((e) => console.error("[telegram username]", e instanceof Error ? e.message : e));
}
