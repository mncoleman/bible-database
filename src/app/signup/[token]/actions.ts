"use server";

import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";

export async function redeemInvite(args: {
  token: string;
  email: string;
  password: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  // Anyone can call this, so the types aren't a promise.
  if ([args?.token, args?.email, args?.password].some((v) => typeof v !== "string")) {
    return { ok: false, error: "Invalid invite" };
  }
  if (args.password.length < 8 || Buffer.byteLength(args.password) > 72) {
    return { ok: false, error: "Use a password of 8 to 72 characters" };
  }
  const submittedEmail = args.email.trim().toLowerCase();

  const client = await db.connect();
  try {
    await client.query("begin");

    const { rows } = await client.query<{
      id: string;
      email: string | null;
      expires_at: string | null;
      used_at: string | null;
    }>(
      "select id, email, expires_at, used_at from invites where token = $1 for update",
      [args.token]
    );
    const invite = rows[0];

    if (!invite) {
      await client.query("rollback");
      return { ok: false, error: "Invalid invite" };
    }
    if (invite.used_at) {
      await client.query("rollback");
      return { ok: false, error: "Invite already used" };
    }
    if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
      await client.query("rollback");
      return { ok: false, error: "Invite expired" };
    }
    if (invite.email && invite.email.toLowerCase() !== submittedEmail) {
      await client.query("rollback");
      return { ok: false, error: "This invite is reserved for a different email" };
    }

    const { rows: existing } = await client.query(
      "select 1 from users where lower(email) = $1",
      [submittedEmail]
    );
    if (existing[0]) {
      await client.query("rollback");
      return { ok: false, error: "An account with this email already exists" };
    }

    const passwordHash = await hashPassword(args.password);
    const { rows: created } = await client.query<{ id: string }>(
      "insert into users (email, password_hash) values ($1, $2) returning id",
      [submittedEmail, passwordHash]
    );

    await client.query(
      "insert into user_settings (user_id) values ($1) on conflict do nothing",
      [created[0].id]
    );
    await client.query(
      `update invites
       set used_at = now(), used_by = $1, used_email = $2
       where id = $3`,
      [created[0].id, submittedEmail, invite.id]
    );

    await client.query("commit");
    return { ok: true };
  } catch (e) {
    await client.query("rollback");
    console.error("[signup]", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't work. Please try again." };
  } finally {
    client.release();
  }
}
