import "server-only";
import crypto from "crypto";

/** It works like a password while it lasts, and someone could send theirs in a
 *  link to sign another person in as them. Telegram makes a new one each time. */
const MAX_AGE_SECONDS = 600;

export type MiniAppUser = { chatUserId: string; username: string | null; name: string };

/** Checks what Telegram handed the page when it opened from Bible Bot. Telegram
 *  signs it with that bot's token, so nobody else can make one.
 *  https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app */
export function verifyMiniApp(initData: string, now = Date.now()): MiniAppUser | null {
  const token = process.env.BIBLE_BOT_TOKEN;
  if (!token || initData.length > 4096) return null;
  const fields = [...new URLSearchParams(initData)];
  const data = Object.fromEntries(fields);
  // Signed as a list of names, so a name twice would be read two ways.
  if (Object.keys(data).length !== fields.length || !/^[0-9a-f]{64}$/.test(data.hash ?? "")) return null;

  const signed = fields
    .filter(([k]) => k !== "hash")
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");
  const key = crypto.createHmac("sha256", "WebAppData").update(token).digest();
  const expected = crypto.createHmac("sha256", key).update(signed).digest();
  if (!crypto.timingSafeEqual(expected, Buffer.from(data.hash, "hex"))) return null;

  const age = now / 1000 - Number(data.auth_date);
  if (!(age > -60 && age < MAX_AGE_SECONDS)) return null;

  try {
    const u = JSON.parse(data.user) as Record<string, unknown>;
    const id = String(u.id ?? "");
    if (!/^\d{1,16}$/.test(id) || u.is_bot === true) return null;
    const text = (v: unknown) => (typeof v === "string" ? v : "");
    return {
      chatUserId: id,
      username: text(u.username) || null,
      name: `${text(u.first_name)} ${text(u.last_name)}`.trim(),
    };
  } catch {
    return null;
  }
}
