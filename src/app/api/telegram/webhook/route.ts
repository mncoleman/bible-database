import { NextResponse } from "next/server";
import crypto from "crypto";
import { decideRequest } from "@/lib/account-requests";
import { botCall, escapeHtml } from "@/lib/telegram-bot";

export const dynamic = "force-dynamic";

type Update = {
  callback_query?: {
    id: string;
    data?: string;
    from: { id: number };
    message?: { message_id: number; chat: { id: number } };
  };
};

function fromTelegram(request: Request): boolean {
  const want = process.env.TELEGRAM_WEBHOOK_SECRET;
  const got = request.headers.get("x-telegram-bot-api-secret-token");
  if (!want || !got) return false;
  const a = Buffer.from(want);
  const b = Buffer.from(got);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Handles the Approve and Deny buttons on account requests. */
export async function POST(request: Request) {
  if (!fromTelegram(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const update = (await request.json().catch(() => null)) as Update | null;
  const q = update?.callback_query;
  // Always answer 200 below here, or Telegram keeps resending the update.
  const done = NextResponse.json({ ok: true });
  if (!q) return done;

  const m = /^acct:([yn]):([0-9a-f-]{36})$/.exec(q.data ?? "");
  const admin = process.env.TELEGRAM_ADMIN_ID;
  let note = "";
  if (m && admin && String(q.from.id) === admin) {
    try {
      const result = await decideRequest(m[2], m[1] === "y");
      const r = result.request;
      if (!result.ok) note = result.reason;
      else if (result.request.status === "denied") note = "Denied. They won't be told.";
      else if (result.emailError)
        note = `Approved, but the email failed: ${result.emailError}. You can resend it from the Users page.`;
      else note = "Approved. The sign-in email is on its way.";
      if (r && q.message) {
        await botCall("editMessageText", {
          chat_id: q.message.chat.id,
          message_id: q.message.message_id,
          parse_mode: "HTML",
          text: `<b>Account request</b>\n\n${escapeHtml(r.name)}\n${escapeHtml(r.email)}\n\n${escapeHtml(note)}`,
        });
      }
    } catch (e) {
      console.error("[telegram webhook]", e instanceof Error ? e.message : e);
      note ||= "Something went wrong. Try the Users page.";
    }
  }
  await botCall("answerCallbackQuery", {
    callback_query_id: q.id,
    ...(note ? { text: note.slice(0, 200) } : {}),
  }).catch(() => {});
  return done;
}
