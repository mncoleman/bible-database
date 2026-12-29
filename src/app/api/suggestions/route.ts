import { after, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { cleanText, readPublicForm } from "@/lib/public-forms";
import { siteOrigin } from "@/lib/site";
import { escapeHtml, notifyAdmin } from "@/lib/telegram-bot";

export const dynamic = "force-dynamic";

/** Suggested resources, from anyone. Listed with the feedback as Resources. */
export async function POST(request: Request) {
  const read = await readPublicForm(request, "suggestion");
  if ("error" in read) return read.error;
  const name = cleanText(read.form.name, 80).toWellFormed();
  const text = cleanText(read.form.text, 1500, true).toWellFormed();
  if (!text) {
    return NextResponse.json({ error: "Describe the resource first." }, { status: 400 });
  }
  const user = await getSessionUser();
  const { rows } = await db.query<{ id: string }>(
    `insert into feedback (user_id, sender_name, kind, message, page)
     values ((select id from users where id = $1), $2, 'resource', $3, '/resources') returning id`,
    [user?.id ?? null, name || null, text]
  );
  // It's saved, so a problem at Telegram doesn't lose it.
  after(async () => {
    try {
      await notifyAdmin(
        `<b>Resource suggestion</b>${name ? ` from ${escapeHtml(name)}` : ""}\n\n${escapeHtml(text)}`,
        [[{ text: "Open", url: `${siteOrigin()}/settings/feedback#${rows[0].id}` }]]
      );
    } catch (e) {
      console.error("[suggestion] Telegram failed", e instanceof Error ? e.message : e);
    }
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}
