import { after, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { FEEDBACK_KINDS, FEEDBACK_MAX, PICKABLE_KINDS, type FeedbackKind } from "@/lib/feedback-kinds";
import { cleanText } from "@/lib/public-forms";
import { rateLimit } from "@/lib/rate-limit";
import { siteOrigin } from "@/lib/site";
import { escapeHtml, notifyAdmin } from "@/lib/telegram-bot";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Addresses can hold invite codes and ids, so only the section is kept, except
 *  where the rest is a book or a settings page. */
function pageName(v: unknown) {
  const path = cleanText(v, 200).split(/[?#]/)[0];
  if (/^\/(read|books|settings)(\/[\w-]+){0,3}$/.test(path)) return path;
  return /^\/[a-z-]*/.exec(path)?.[0] ?? "/";
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("unauthenticated", 401);
  const raw = await request.text().catch(() => "");
  if (raw.length > 20_000) return fail("That's too long.", 413);
  let body: Record<string, unknown> | null = null;
  try {
    body = JSON.parse(raw);
  } catch {}
  if (!body || typeof body !== "object") return fail("Invalid request", 400);

  const kind: FeedbackKind | undefined = PICKABLE_KINDS.find((k) => k === body.kind);
  if (!kind) return fail("Invalid request", 400);
  const message = cleanText(body.message, FEEDBACK_MAX, true).toWellFormed();
  if (message.length < 3) return fail("Write a little more first.", 400);
  if (!rateLimit(`feedback:${user.id}`, 10, 24 * 3600_000) || !rateLimit("feedback-all", 200, 24 * 3600_000)) {
    return fail("That's a lot of feedback for one day. Please send the rest tomorrow.", 429);
  }
  const page = pageName(body.page);

  const { rows } = await db.query<{ id: string; name: string | null }>(
    `insert into feedback (user_id, kind, message, page)
     select u.id, $2, $3, $4 from users u where u.id = $1
     returning id, (
       select coalesce(s.display_name, u.name, u.email)
       from users u left join user_settings s on s.user_id = u.id where u.id = $1
     ) as name`,
    [user.id, kind, message, page]
  );
  if (!rows[0]) return fail("unauthenticated", 401);
  const { id, name } = rows[0];

  // It's saved, so a problem at Telegram doesn't lose it.
  after(async () => {
    try {
      await notifyAdmin(
        `<b>${FEEDBACK_KINDS[kind].label}</b> from ${escapeHtml(name ?? "someone")}\nPage: ${escapeHtml(page)}\n\n<blockquote>${escapeHtml(message)}</blockquote>`,
        [[{ text: "Open to reply", url: `${siteOrigin()}/settings/feedback#${id}` }]]
      );
    } catch (e) {
      console.error("[feedback] Telegram failed", e instanceof Error ? e.message : e);
    }
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}
