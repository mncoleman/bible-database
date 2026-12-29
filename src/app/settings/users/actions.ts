"use server";

import { db } from "@/lib/db";
import { ADMIN_EMAIL, isAdmin, isAdminEmail, requireAdmin, requireOwner } from "@/lib/admin";
import { createLoginLink } from "@/lib/auth/login-links";
import { endSessions } from "@/lib/auth/server";
import { findUserById, unlinkTelegram, type DbUser } from "@/lib/auth/users";
import { sendPasswordResetEmail } from "@/lib/email";
import { cycleByKey, inGroupPlan, parseConfig } from "@/lib/plan/plan";
import { loadPlans } from "@/lib/plan/store";
import { cleanText, isEmail } from "@/lib/public-forms";
import { decideRequest, emailApproval, type AccountRequest } from "@/lib/account-requests";
import crypto from "crypto";
import { revalidatePath } from "next/cache";

export type AdminUser = {
  id: string;
  email: string | null;
  name: string | null;
  /** What friends and groups see, once they've set it up. */
  display_name: string | null;
  username: string | null;
  has_password: boolean;
  has_telegram: boolean;
  telegram_username: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  last_read: string | null;
  groups: string[];
  plan: string | null;
  isAdmin: boolean;
  /** The one who can make others admins. */
  isOwner: boolean;
};

export type Result = { ok: boolean; message: string };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const GONE: Result = { ok: false, message: "That user no longer exists." };

const PROTECTED: Result = { ok: false, message: "Only the owner can change an admin's account." };

/** The account to change, after checking who's asking. An admin's account is
 *  the owner's to change: with someone's email, you could sign in as them. */
async function target(id: string): Promise<DbUser | Result> {
  const me = await requireAdmin();
  const user = typeof id === "string" && UUID.test(id) ? await findUserById(id) : null;
  if (!user) return GONE;
  return !isAdminEmail(me.email) && (await isAdmin(user)) ? PROTECTED : user;
}

/** Makes someone an admin, or takes it away. */
export async function setAdmin(id: string, on: boolean): Promise<Result> {
  await requireOwner();
  const user = typeof id === "string" && UUID.test(id) ? await findUserById(id) : null;
  if (!user) return GONE;
  if (isAdminEmail(user.email)) return { ok: false, message: "The owner is always an admin." };
  await db.query("update users set is_admin = $2 where id = $1", [id, on === true]);
  revalidatePath("/settings/users");
  return { ok: true, message: on === true ? "They're an admin now" : "They're no longer an admin" };
}

export type Invite = {
  id: string;
  token: string;
  email: string | null;
  created_at: string;
  expires_at: string | null;
  used_at: string | null;
  used_by: string | null;
  used_email: string | null;
  note: string | null;
};

export async function listUsers(): Promise<AdminUser[]> {
  await requireAdmin();
  await loadPlans();
  const { rows } = await db.query<Omit<AdminUser, "plan" | "isAdmin" | "isOwner"> & { config: unknown; made_admin: boolean | null }>(
    `select u.id, (to_jsonb(u) ->> 'is_admin')::boolean as made_admin, u.email, u.name, s.display_name, s.username, u.password_hash is not null as has_password,
            t.user_id is not null as has_telegram, t.telegram_username, u.created_at, u.last_sign_in_at, p.config,
            (select max(date) from log_entries l where l.user_id = u.id) as last_read,
            array(select g.name from group_members m join groups g on g.id = m.group_id
                  where m.user_id = u.id order by g.is_challenge desc, g.name) as groups
     from users u
     left join user_settings s on s.user_id = u.id
     left join telegram_identities t on t.user_id = u.id
     left join reading_plans p on p.user_id = u.id
     order by lower(coalesce(nullif(u.name, ''), s.display_name, u.email)), u.created_at`
  );
  return rows.map(({ config, made_admin, ...u }) => {
    const c = parseConfig(config);
    return { ...u, plan: c && (inGroupPlan(c) ? cycleByKey(c.k)!.plan.name : "Own plan"), isAdmin: isAdminEmail(u.email) || made_admin === true, isOwner: isAdminEmail(u.email) };
  });
}

export async function listPendingRequests(): Promise<AccountRequest[]> {
  await requireAdmin();
  const { rows } = await db.query<AccountRequest>(
    "select * from account_requests where status = 'pending' order by created_at"
  );
  return rows;
}

export async function decide(id: string, approve: boolean): Promise<Result> {
  await requireAdmin();
  const r = await decideRequest(id, approve);
  revalidatePath("/settings/users");
  if (!r.ok) return { ok: false, message: r.reason };
  if (r.emailError) return { ok: false, message: `Approved, but the email failed: ${r.emailError}` };
  return { ok: true, message: approve ? "Approved. The sign-in email is on its way." : "Request denied" };
}

/** For someone who was approved but hasn't managed to sign in. */
export async function resendWelcome(id: string): Promise<Result> {
  const user = await target(id);
  if ("ok" in user) return user;
  return email(user, (to) => emailApproval(user.id, to, user.name || "there"), "Welcome email sent");
}

export async function sendPasswordReset(id: string): Promise<Result> {
  const user = await target(id);
  if ("ok" in user) return user;
  return email(
    user,
    async (to) => sendPasswordResetEmail(to, await createLoginLink(user.id, 24 * 60, true)),
    "Password reset email sent"
  );
}

async function email(user: DbUser, send: (to: string) => Promise<void>, done: string): Promise<Result> {
  if (!user.email) return { ok: false, message: "This account has no email address." };
  try {
    await send(user.email);
    return { ok: true, message: `${done} to ${user.email}` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "The email could not be sent" };
  }
}

export async function updateAccount(id: string, v: { name: string; email: string }): Promise<Result> {
  const user = await target(id);
  if ("ok" in user) return user;
  const name = cleanText(v?.name, 80).toWellFormed();
  const address = cleanText(v?.email, 255).toLowerCase();
  const changed = address !== (user.email ?? "").toLowerCase();
  if (changed) {
    if (isAdminEmail(user.email) || address === ADMIN_EMAIL.toLowerCase()) {
      return { ok: false, message: "The owner's email address can't be changed here." };
    }
    if (!address) return { ok: false, message: "An email address can be changed, but not removed." };
    if (!isEmail(address)) return { ok: false, message: "Enter a valid email address." };
  }
  try {
    await db.query("update users set name = $2, email = $3 where id = $1", [id, name || null, changed ? address : user.email]);
  } catch (e) {
    if ((e as { code?: string }).code === "23505") {
      return { ok: false, message: "Another account already uses that email address." };
    }
    throw e;
  }
  if (changed) {
    // Links already sent went to the old address, and sessions hold it too.
    await db.query("delete from login_tokens where user_id = $1", [id]);
    await endSessions(id);
  }
  revalidatePath("/settings/users");
  return { ok: true, message: changed ? "Saved. They need to sign in again." : "Saved" };
}

export async function signOutUser(id: string): Promise<Result> {
  const user = await target(id);
  if ("ok" in user) return user;
  await db.query("delete from login_tokens where user_id = $1", [id]);
  await endSessions(id);
  return { ok: true, message: "Signed out on every device" };
}

export async function unlinkUserTelegram(id: string): Promise<Result> {
  const user = await target(id);
  if ("ok" in user) return user;
  if (!user.email) return { ok: false, message: "Telegram is the only way into this account. Add an email address first." };
  await unlinkTelegram(id);
  revalidatePath("/settings/users");
  return { ok: true, message: "Telegram unlinked" };
}

export async function listInvites(): Promise<Invite[]> {
  await requireAdmin();
  const { rows } = await db.query<Invite>(
    `select id, token, email, created_at, expires_at, used_at, used_by, used_email, note
     from invites order by created_at desc`
  );
  return rows;
}

export async function createInvite(args: {
  email: string | null;
  expiresInDays: number | null;
  note: string | null;
}): Promise<Invite> {
  const user = await requireAdmin();

  const token = crypto.randomBytes(24).toString("base64url");
  const expires_at = args.expiresInDays
    ? new Date(Date.now() + args.expiresInDays * 86400_000).toISOString()
    : null;

  const { rows } = await db.query<Invite>(
    `insert into invites (token, email, expires_at, note, created_by)
     values ($1, $2, $3, $4, $5) returning *`,
    [token, args.email, expires_at, args.note, user.id]
  );

  revalidatePath("/settings/users");
  return rows[0];
}

export async function revokeInvite(id: string) {
  await requireAdmin();
  await db.query("delete from invites where id = $1", [id]);
  revalidatePath("/settings/users");
}

export async function deleteUser(id: string): Promise<Result> {
  const user = await target(id);
  if ("ok" in user) return user;
  if (isAdminEmail(user.email)) return { ok: false, message: "The owner's account can't be deleted here." };
  // log_entries / user_settings / telegram_identities all cascade on delete.
  await db.query("delete from users where id = $1", [id]);
  revalidatePath("/settings/users");
  return { ok: true, message: "User deleted" };
}
