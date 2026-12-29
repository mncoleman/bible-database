import "server-only";
import { escapeHtml } from "@/lib/telegram-bot";

async function send(to: string, subject: string, html: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    // Lets the flow be tested locally without sending anything.
    if (process.env.NODE_ENV !== "production") {
      console.log(`[email] to ${to}: ${subject}\n${text}`);
      return;
    }
    throw new Error("Email isn't set up (RESEND_API_KEY or EMAIL_FROM is missing)");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, text }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    console.error("[email] rejected", res.status, await res.text().catch(() => ""));
    throw new Error(`The email service refused the message (${res.status})`);
  }
}

function layout(heading: string, body: string[], button: string, url: string, note: string) {
  const p = (t: string) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#333">${escapeHtml(t)}</p>`;
  return `<!doctype html><html><body style="margin:0;background:#f2f3f5;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:12px;padding:32px">
<tr><td>
<p style="margin:0 0 24px;font-size:15px;font-weight:600;color:#666">Bible Tracker</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#111">${escapeHtml(heading)}</h1>
${body.map(p).join("\n")}
<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;font-size:16px;font-weight:600;padding:12px 24px;border-radius:8px">${escapeHtml(button)}</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#777">${escapeHtml(note)}</p>
</td></tr></table></td></tr></table></body></html>`;
}

export async function sendApprovalEmail(to: string, name: string, url: string, origin: string) {
  const heading = "Your account is ready";
  const body = [
    `Hi ${name}, your account for Bible Tracker has been created. Use the button below to sign in.`,
  ];
  const note = `The link works once and expires in 7 days. After that, enter this email address at ${origin}/login and a new link will be sent to you.`;
  await send(
    to,
    "Your account for Bible Tracker is ready",
    layout(heading, body, "Sign in", url, note),
    `${body[0]}\n\n${url}\n\n${note}`
  );
}

/** Leaves the reply itself out, so it's only read signed in. */
export async function sendFeedbackReplyEmail(to: string, url: string) {
  const body = "The feedback you sent in Bible Tracker has a reply. Use the button below to read it.";
  const note = "You're getting this because you sent feedback in Bible Tracker.";
  await send(
    to,
    "Your feedback has a reply",
    layout("Your feedback has a reply", [body], "Read the reply", url, note),
    `${body.replace("the button", "the link")}\n\n${url}\n\n${note}`
  );
}

export async function sendSignInEmail(to: string, url: string) {
  const body = "Use the button below to sign in to Bible Tracker. Once you're in, you can set a new password in Settings.";
  const note =
    "The link works once and expires in 30 minutes. If you didn't ask for it, you can ignore this email.";
  await send(
    to,
    "Sign in to Bible Tracker",
    layout("Sign in", [body], "Sign in", url, note),
    `${body.replace("the button", "the link")}\n\n${url}\n\n${note}`
  );
}

/** Sent by the admin, for someone who can't get in. */
export async function sendPasswordResetEmail(to: string, url: string) {
  const body = "Use the button below to sign in to Bible Tracker and set a new password.";
  const note = "The link works once and expires in 24 hours. If you don't need it, you can ignore this email.";
  await send(
    to,
    "Set a new password for Bible Tracker",
    layout("Set a new password", [body], "Set a new password", url, note),
    `${body.replace("the button", "the link")}\n\n${url}\n\n${note}`
  );
}
