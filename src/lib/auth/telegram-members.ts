import "server-only";
import { db } from "@/lib/db";
import { after } from "next/server";
import { findUserById, touchLastSignIn, type DbUser } from "@/lib/auth/users";
import { rateLimit } from "@/lib/rate-limit";
import { botCall, escapeHtml, notifyAdmin } from "@/lib/telegram-bot";

/** Whether a Telegram user is in the challenge group. Bible Bot has to be an
 *  admin there to look people up. Throws when it can't find out. */
export async function isGroupMember(telegramUserId: string): Promise<boolean> {
  const chat = process.env.TELEGRAM_GROUP_ID;
  if (!chat) throw new Error("TELEGRAM_GROUP_ID is missing");
  let m: { status?: string; is_member?: boolean };
  try {
    m = await botCall("getChatMember", { chat_id: chat, user_id: Number(telegramUserId) });
  } catch (e) {
    // Telegram answers this way about people it has never seen near the group.
    if (e instanceof Error && /(user|member) not found|PARTICIPANT_ID_INVALID/i.test(e.message)) return false;
    throw e;
  }
  return (
    m.status === "creator" ||
    m.status === "administrator" ||
    m.status === "member" ||
    (m.status === "restricted" && m.is_member === true)
  );
}

/** Keeps the name from Telegram for an account that has none, so the Friends
 *  page can suggest it. Never replaces one. */
export async function fillName(userId: string, name: string) {
  if (name) await db.query("update users set name = $2 where id = $1 and coalesce(name, '') = ''", [userId, name]);
}

/** The Mini App only knows someone's real id, not their sign-in id, so accounts
 *  made there hold this until they use the normal sign-in once. */
const placeholder = (chatUserId: string) => `chat:${chatUserId}`;

/** Replaces the placeholder once the sign-in id is known. */
export async function keepSignInId(telegramId: string, chatUserId: string) {
  await db.query(
    `update telegram_identities set telegram_id = $1 where telegram_id = $2
       and not exists (select 1 from telegram_identities where telegram_id = $1)`,
    [telegramId, placeholder(chatUserId)]
  );
}

type SignIn = {
  /** Null from the Mini App. */
  telegramId: string | null;
  chatUserId: string | null;
  username: string | null;
  name: string;
};

/** Finds the account of someone Telegram vouched for. People in the challenge
 *  group get one the first time; anyone else has to request one. */
export async function signInWithTelegram(t: SignIn): Promise<{ user: DbUser; isNew: boolean } | { error: string }> {
  // The real id is checked too, so the same person never gets a second account.
  const { rows } = await db.query<{ user_id: string }>(
    `select user_id from telegram_identities where telegram_id = $1 or chat_user_id = $2
     order by (telegram_id = $1) desc nulls last limit 1`,
    [t.telegramId, t.chatUserId]
  );
  let user: DbUser | null;
  if (rows[0]) {
    user = await findUserById(rows[0].user_id);
    if (!user) return { error: "user_not_found" };
    await fillName(user.id, t.name);
    if (t.chatUserId) {
      await db.query(
        "update telegram_identities set chat_user_id = $2, telegram_username = coalesce($3, telegram_username) where user_id = $1",
        [user.id, t.chatUserId, t.username]
      );
    }
  } else {
    // The sign-in id is different for every app, so the group is checked with
    // the real one.
    if (!t.chatUserId) return { error: "group_check_failed" };
    try {
      if (!(await isGroupMember(t.chatUserId))) return { error: "telegram_not_in_group" };
      if (!rateLimit("telegram-signup-all", 20, 24 * 3600_000)) return { error: "too_many_signups" };
      user = await createTelegramUser({
        telegramId: t.telegramId ?? placeholder(t.chatUserId),
        chatUserId: t.chatUserId,
        username: t.username,
        name: t.name,
      });
    } catch (e) {
      console.error("[telegram sign-in] failed", e instanceof Error ? e.message : e);
      return { error: "group_check_failed" };
    }
    after(() =>
      notifyAdmin(
        `<b>New account through Telegram</b>\n\n${escapeHtml(t.name || "No name")}${t.username ? `\n@${escapeHtml(t.username)}` : ""}`
      ).catch((e) => console.error("[telegram sign-in] notice failed", e instanceof Error ? e.message : e))
    );
  }
  await touchLastSignIn(user.id);
  return { user, isNew: !rows[0] };
}

/** Creates an account with no email or password: Telegram is how it signs in. */
async function createTelegramUser(t: {
  telegramId: string;
  chatUserId: string;
  username: string | null;
  name: string;
}): Promise<DbUser> {
  const client = await db.connect();
  try {
    await client.query("begin");
    // Two sign-ins at once must not make two accounts.
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [t.chatUserId]);
    const { rows: linked } = await client.query<{ user_id: string }>(
      "select user_id from telegram_identities where telegram_id = $1 or chat_user_id = $2",
      [t.telegramId, t.chatUserId]
    );
    let id = linked[0]?.user_id;
    if (!id) {
      const { rows } = await client.query<{ id: string }>(
        "insert into users (email, name) values (null, $1) returning id",
        [t.name || t.username || "Telegram user"]
      );
      id = rows[0].id;
      await client.query("insert into user_settings (user_id) values ($1)", [id]);
      await client.query(
        `insert into telegram_identities (user_id, telegram_id, telegram_username, first_name, chat_user_id)
         values ($1, $2, $3, $4, $5)`,
        [id, t.telegramId, t.username, t.name, t.chatUserId]
      );
    }
    await client.query("commit");
    return (await findUserById(id))!;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}
