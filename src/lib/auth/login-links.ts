import "server-only";
import { rateLimit } from "@/lib/rate-limit";
import crypto from "crypto";
import { db } from "@/lib/db";
import { siteOrigin } from "@/lib/site";

const hash = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

/** Creates a single-use sign-in link. The token sits after the # so it never
 *  reaches server logs or Referer headers. */
export async function createLoginLink(userId: string, minutes: number): Promise<string> {
  const token = crypto.randomBytes(32).toString("base64url");
  // Housekeeping: old links are useless, so the table stays tiny.
  await db.query("delete from login_tokens where expires_at < now() - interval '1 day'");
  await db.query(
    `insert into login_tokens (token_hash, user_id, expires_at)
     values ($1, $2, now() + make_interval(mins => $3))`,
    [hash(token), userId, minutes]
  );
  return `${siteOrigin()}/sign-in#${token}`;
}

export async function redeemLoginToken(
  token: string
): Promise<{ id: string; email: string } | null> {
  const { rows } = await db.query<{ id: string; email: string }>(
    `with t as (
       update login_tokens set used_at = now()
       where token_hash = $1 and used_at is null and expires_at > now()
       returning user_id
     )
     select u.id, u.email from users u join t on t.user_id = u.id`,
    [hash(token)]
  );
  return rows[0] ?? null;
}

/** True just after an emailed link was used, which proves inbox access and so
 *  allows replacing a forgotten password. */
export async function usedLinkRecently(userId: string): Promise<boolean> {
  const { rows } = await db.query(
    `select 1 from login_tokens
     where user_id = $1 and used_at > now() - interval '30 minutes' limit 1`,
    [userId]
  );
  return rows.length > 0;
}

/**
 * Whether a requested sign-in email may go out. The total stays under the mail
 * provider's daily quota so nobody can use it up and block approval emails.
 */
export const mayEmailLink = (userId: string) =>
  rateLimit(`link-user:${userId}`, 5, 3600_000) &&
  rateLimit(`link-user-day:${userId}`, 10, 24 * 3600_000) &&
  rateLimit("link-all", 50, 24 * 3600_000);
