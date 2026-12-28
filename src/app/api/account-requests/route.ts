import { after, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { findUserByEmail } from "@/lib/auth/users";
import { createLoginLink, mayEmailLink } from "@/lib/auth/login-links";
import { sendSignInEmail } from "@/lib/email";
import { cleanText, readPublicForm } from "@/lib/public-forms";
import { escapeHtml, notifyAdmin } from "@/lib/telegram-bot";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const read = await readPublicForm(request, "account-request");
  if ("error" in read) return read.error;
  const name = cleanText(read.form.name, 80);
  const email = cleanText(read.form.email, 254).toLowerCase();
  const message = cleanText(read.form.message, 1000, true);
  if (!name) return NextResponse.json({ error: "Enter your name." }, { status: 400 });
  // Plain ASCII only: look-alike letters could pass for a friend's address.
  if (!/^[\x21-\x7e]+$/.test(email) || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  // The reply is the same in every case (and messages go out after it), so it can't be used to find out who
  // has an account.
  const done = NextResponse.json({ ok: true }, { status: 201 });

  const existing = await findUserByEmail(email);
  if (existing) {
    after(async () => {
      if (!mayEmailLink(existing.id)) return;
      try {
        await sendSignInEmail(existing.email, await createLoginLink(existing.id, 30));
      } catch (e) {
        console.error("[account request] sign-in email failed", e instanceof Error ? e.message : e);
      }
    });
    return done;
  }

  const { rows } = await db.query<{ id: string }>(
    `insert into account_requests (name, email, message) values ($1, $2, $3)
     on conflict do nothing returning id`,
    [name, email, message || null]
  );
  if (!rows[0]) return done; // Already waiting for an answer.

  after(async () => {
    try {
      await notifyAdmin(
        [
          "<b>Account request</b>",
          `${escapeHtml(name)}\n${escapeHtml(email)}`,
          message && `<blockquote>${escapeHtml(message)}</blockquote>`,
        ]
          .filter(Boolean)
          .join("\n\n"),
        [
          [
            { text: "Approve", callback_data: `acct:y:${rows[0].id}` },
            { text: "Deny", callback_data: `acct:n:${rows[0].id}` },
          ],
        ]
      );
    } catch (e) {
      // The request is saved and shows on the Users page either way.
      console.error("[account request] Telegram failed", e instanceof Error ? e.message : e);
    }
  });
  return done;
}
