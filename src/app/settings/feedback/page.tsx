import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdminEmail } from "@/lib/admin";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { FEEDBACK_KINDS, type FeedbackKind } from "@/lib/feedback-kinds";
import { FeedbackClient } from "./feedback-client";

export const metadata: Metadata = { title: "Feedback" };
export const dynamic = "force-dynamic";

const when = new Intl.DateTimeFormat("en-US", { timeZone: "America/Denver", dateStyle: "medium" });

/** The admin sees everyone's. Everyone else sees only their own. */
export default async function FeedbackPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/settings/feedback");
  const isAdmin = isAdminEmail(user.email);
  const { rows } = await db.query<{
    id: string;
    kind: FeedbackKind;
    message: string;
    page: string;
    created_at: Date;
    reply: string | null;
    replied_at: Date | null;
    name: string | null;
    has_account: boolean;
  }>(
    `select f.id, f.kind, f.message, f.page, f.created_at, f.reply, f.replied_at,
            coalesce(s.display_name, u.name, u.email, f.sender_name || ' (not signed in)') as name, u.id is not null as has_account
     from feedback f
     left join users u on u.id = f.user_id
     left join user_settings s on s.user_id = f.user_id
     where $2 or f.user_id = $1
     order by f.created_at desc`,
    [user.id, isAdmin]
  );
  return (
    <FeedbackClient
      isAdmin={isAdmin}
      items={rows.map((r) => ({
        id: r.id,
        kind: FEEDBACK_KINDS[r.kind].label,
        message: r.message,
        page: r.page,
        when: when.format(new Date(r.created_at)),
        name: isAdmin ? (r.name ?? (r.kind === "resource" ? "a visitor" : "Deleted account")) : null,
        canReply: isAdmin && r.has_account,
        reply: r.reply,
        repliedWhen: r.replied_at && when.format(new Date(r.replied_at)),
      }))}
    />
  );
}
