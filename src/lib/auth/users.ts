import "server-only";
import { db } from "@/lib/db";

export type DbUser = {
  id: string;
  /** Null for accounts made by signing in with Telegram. */
  email: string | null;
  /** Null until the user sets one; they sign in by emailed link or Telegram. */
  password_hash: string | null;
  name: string | null;
  created_at: string;
  last_sign_in_at: string | null;
};

export async function findUserByEmail(email: string): Promise<DbUser | null> {
  const { rows } = await db.query<DbUser>(
    "select * from users where lower(email) = lower($1)",
    [email.trim()]
  );
  return rows[0] ?? null;
}

export async function findUserById(id: string): Promise<DbUser | null> {
  const { rows } = await db.query<DbUser>("select * from users where id = $1", [
    id,
  ]);
  return rows[0] ?? null;
}

export async function touchLastSignIn(id: string): Promise<void> {
  await db.query("update users set last_sign_in_at = now() where id = $1", [id]);
}

/** Only for accounts with an email address: without one, Telegram is the only way in. */
export async function unlinkTelegram(id: string): Promise<void> {
  await db.query("delete from telegram_identities where user_id = $1", [id]);
  // These were for the account that was linked.
  await db.query("update user_settings set telegram_notify = false, show_telegram = false where user_id = $1", [id]);
}
