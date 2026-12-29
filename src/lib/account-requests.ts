import "server-only";
import { db } from "@/lib/db";
import { createLoginLink } from "@/lib/auth/login-links";
import { sendApprovalEmail } from "@/lib/email";
import { buildPlan, fromHash } from "@/lib/plan/plan";
import { loadPlans, savePlan } from "@/lib/plan/store";
import { siteOrigin } from "@/lib/site";

export type AccountRequest = {
  id: string;
  name: string;
  email: string;
  message: string | null;
  /** The plan they chose first, as in a share link. */
  plan: string | null;
  status: "pending" | "approved" | "denied";
  created_at: string;
  decided_at: string | null;
};

const APPROVAL_LINK_MINUTES = 7 * 24 * 60;

export type Decision =
  | { ok: true; request: AccountRequest; emailError: string | null }
  | { ok: false; reason: string; request: AccountRequest | null };

/** Approves or denies a pending request. Shared by Telegram and the Users page;
 *  the row lock means a double tap can't act twice. */
export async function decideRequest(id: string, approve: boolean): Promise<Decision> {
  await loadPlans();
  const client = await db.connect();
  let request: AccountRequest;
  let userId: string | null = null;
  try {
    await client.query("begin");
    const { rows } = await client.query<AccountRequest>(
      "select * from account_requests where id = $1 for update",
      [id]
    );
    request = rows[0];
    if (!request || request.status !== "pending") {
      await client.query("rollback");
      return {
        ok: false,
        request: request ?? null,
        reason: request ? `This request was already ${request.status}.` : "This request no longer exists.",
      };
    }
    if (approve) {
      const { rows: made } = await client.query<{ id: string }>(
        `insert into users (email, name) values ($1, $2)
         on conflict do nothing returning id`,
        [request.email, request.name]
      );
      // The address may have gained an account since, through an invite.
      userId =
        made[0]?.id ??
        (
          await client.query<{ id: string }>(
            "select id from users where lower(email) = lower($1)",
            [request.email]
          )
        ).rows[0].id;
      await client.query(
        "insert into user_settings (user_id) values ($1) on conflict do nothing",
        [userId]
      );
      const plan = made[0] ? planFrom(request.plan) : null;
      if (plan) await savePlan(client, userId, plan, true);
    }
    const { rows: updated } = await client.query<AccountRequest>(
      "update account_requests set status = $2, decided_at = now() where id = $1 returning *",
      [id, approve ? "approved" : "denied"]
    );
    request = updated[0];
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }

  let emailError: string | null = null;
  if (userId) {
    try {
      await emailApproval(userId, request.email, request.name);
    } catch (e) {
      emailError = e instanceof Error ? e.message : "The email could not be sent";
    }
  }
  return { ok: true, request, emailError };
}

/** Anyone can send this, so a bad one is left out rather than blocking approval. */
function planFrom(text: string | null) {
  try {
    const plan = text ? fromHash(text) : null;
    return plan && buildPlan(plan).days.length ? plan : null;
  } catch {
    return null;
  }
}

export async function emailApproval(userId: string, email: string, name: string) {
  const url = await createLoginLink(userId, APPROVAL_LINK_MINUTES);
  await sendApprovalEmail(email, name, url, siteOrigin());
}
