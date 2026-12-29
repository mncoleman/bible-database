"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { sendFeedbackReplyEmail } from "@/lib/email";
import { FEEDBACK_MAX } from "@/lib/feedback-kinds";
import { cleanText } from "@/lib/public-forms";
import { siteOrigin } from "@/lib/site";
import { tell } from "@/lib/telegram-user";

export type Result = { ok: boolean; message: string };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const GONE: Result = { ok: false, message: "That feedback was already deleted." };

export async function replyToFeedback(id: string, text: string): Promise<Result> {
  await requireAdmin();
  const reply = cleanText(text, FEEDBACK_MAX, true).toWellFormed();
  if (typeof id !== "string" || !UUID.test(id)) return GONE;
  if (!reply) return { ok: false, message: "Write a reply first." };

  // Changing a reply keeps its date, so it isn't announced twice.
  const { rows } = await db.query<{ first: boolean; user_id: string | null; email: string | null }>(
    `update feedback f set reply = $2, replied_at = coalesce(f.replied_at, now())
     from (select x.id, x.replied_at, u.email from feedback x left join users u on u.id = x.user_id
           where x.id = $1 for update of x) old
     where f.id = old.id
     returning old.replied_at is null as first, f.user_id, old.email`,
    [id, reply]
  );
  const r = rows[0];
  if (!r) return GONE;
  revalidatePath("/settings/feedback");
  if (!r.first) return { ok: true, message: "Reply updated" };
  if (!r.user_id) return { ok: true, message: "Reply saved, but that account was deleted" };
  const announce = () =>
    tell(r.user_id!, "reply", "Your feedback has a reply", { text: "Read the reply", path: `/settings/feedback#${id}` });
  if (!r.email) {
    announce();
    return { ok: true, message: "Reply sent in the app. That account has no email address." };
  }
  try {
    await sendFeedbackReplyEmail(r.email, `${siteOrigin()}/settings/feedback#${id}`);
    announce();
    return { ok: true, message: "Reply sent in the app and by email" };
  } catch (e) {
    console.error("[feedback] email failed", e instanceof Error ? e.message : e);
    // Taken back, so sending it again announces it properly.
    await db.query("update feedback set reply = null, replied_at = null where id = $1 and reply = $2", [id, reply]);
    return { ok: false, message: "The email didn't send, so the reply wasn't either. Please try again." };
  }
}

export async function deleteFeedback(id: string): Promise<Result> {
  await requireAdmin();
  if (typeof id !== "string" || !UUID.test(id)) return GONE;
  await db.query("delete from feedback where id = $1", [id]);
  revalidatePath("/settings/feedback");
  return { ok: true, message: "Feedback deleted" };
}
