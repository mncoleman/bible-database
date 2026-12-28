import "server-only";
import { db } from "@/lib/db";
import { findUserById, type DbUser } from "@/lib/auth/users";
import { botCall } from "@/lib/telegram-bot";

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

/** Creates an account with no email or password: Telegram is how it signs in. */
export async function createTelegramUser(t: {
  telegramId: string;
  chatUserId: string;
  username: string | null;
  name: string;
}): Promise<DbUser> {
  const client = await db.connect();
  try {
    await client.query("begin");
    // Two sign-ins at once must not make two accounts.
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [t.telegramId]);
    const { rows: linked } = await client.query<{ user_id: string }>(
      "select user_id from telegram_identities where telegram_id = $1",
      [t.telegramId]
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
