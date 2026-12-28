import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { FEEDBACK_KINDS, type FeedbackKind } from "@/lib/feedback-kinds";
import { FeedbackClient } from "./feedback-client";

export const metadata: Metadata = { title: "Feedback" };
export const dynamic = "force-dynamic";

const when = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Denver",
  dateStyle: "medium",
  timeStyle: "short",
});

export default async function FeedbackPage() {
  await requireAdmin();
  const { rows } = await db.query<{
    id: string;
    kind: FeedbackKind;
    message: string;
    page: string;
    created_at: Date;
    name: string | null;
  }>(
    `select f.id, f.kind, f.message, f.page, f.created_at,
            coalesce(s.display_name, u.name, u.email) as name
     from feedback f
     left join users u on u.id = f.user_id
     left join user_settings s on s.user_id = f.user_id
     order by f.created_at desc`
  );
  return (
    <FeedbackClient
      items={rows.map((r) => ({
        id: r.id,
        kind: FEEDBACK_KINDS[r.kind].label,
        message: r.message,
        page: r.page,
        when: when.format(new Date(r.created_at)),
        name: r.name ?? "Deleted account",
      }))}
    />
  );
}
