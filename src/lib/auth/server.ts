import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import {
  SESSION_COOKIE,
  verifySession,
  type SessionUser,
  type VerifiedSession,
} from "@/lib/auth/session";

/** Current session, or null. Checked against the database so a deleted account
 *  or a session ended from another device stops working right away. Runs once
 *  per request however often it's called. */
export const getSession = cache(async (): Promise<VerifiedSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;
  if (!session) return null;
  // Tokens hold whole seconds, so a sign-in in the same second still counts.
  const { rows } = await db.query(
    `select 1 from users
     where id = $1 and date_trunc('second', sessions_valid_from) <= to_timestamp($2)`,
    [session.id, session.signedInAt]
  );
  return rows[0] ? session : null;
});

/** Current user from the session cookie, or null. Server-side only. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getSession();
  return session && { id: session.id, email: session.email };
}

/** Ends every session of this account. Give the caller a new cookie afterwards
 *  if they should stay signed in. */
export async function endSessions(userId: string) {
  await db.query("update users set sessions_valid_from = now() where id = $1", [userId]);
  // A device that was signed out must stop showing this person's notifications.
  await db.query("delete from push_subscriptions where user_id = $1", [userId]);
}

/** Like getSessionUser but throws a 401-worthy error when unauthenticated. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("unauthenticated");
  return user;
}
