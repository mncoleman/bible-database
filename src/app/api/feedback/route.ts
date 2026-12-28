import { after, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { FEEDBACK_KINDS, FEEDBACK_MAX, type FeedbackKind } from "@/lib/feedback-kinds";
import { createIssue } from "@/lib/github";
import { cleanText } from "@/lib/public-forms";
import { rateLimit } from "@/lib/rate-limit";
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

  const kind = body.kind as FeedbackKind;
  if (typeof kind !== "string" || !Object.hasOwn(FEEDBACK_KINDS, kind)) return fail("Invalid request", 400);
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

  // It's saved, so a problem at GitHub or Telegram doesn't lose it.
  after(async () => {
    const { label, githubLabel } = FEEDBACK_KINDS[kind];
    let issue: string | null = null;
    try {
      const first = message.split("\n")[0];
      issue = await createIssue(
        `${label}: ${first.length > 80 ? `${first.slice(0, 79).toWellFormed()}…` : first}`,
        issueBody(message, page),
        [githubLabel, "app-feedback"]
      );
      await db.query("update feedback set issue_url = $2 where id = $1", [id, issue]);
    } catch (e) {
      console.error("[feedback] issue failed", e instanceof Error ? e.message : e);
    }
    try {
      await notifyAdmin(
        `<b>${label}</b> from ${escapeHtml(name ?? "someone")}\nPage: ${escapeHtml(page)}\n\n<blockquote>${escapeHtml(message)}</blockquote>` +
          (issue ? "" : "\n\nThe GitHub issue couldn't be created. The feedback is saved."),
        issue ? [[{ text: "Open the issue", url: issue }]] : undefined
      );
    } catch (e) {
      console.error("[feedback] Telegram failed", e instanceof Error ? e.message : e);
    }
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}

/** The message goes in a code block, so nothing in it can mention people, link
 *  other issues or load pictures. */
function issueBody(message: string, page: string) {
  const longest = Math.max(2, ...(message.match(/`+/g) ?? []).map((t) => t.length));
  const fence = "`".repeat(longest + 1);
  return `${fence}text\n${message}\n${fence}\n\nPage: \`${page}\`\n\nSent from the feedback button in the app.`;
}
