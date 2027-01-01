import "server-only";
import { botCall, botFile } from "@/lib/telegram-bot";

const KEEP = 6 * 3600_000;
const kept = new Map<string, { until: number; photo: Promise<ArrayBuffer | null> }>();

async function fetchPhoto(chatUserId: string): Promise<ArrayBuffer | null> {
  const ask = () =>
    botCall<{ photos: { file_id: string; width: number }[][] }>("getUserProfilePhotos", { user_id: Number(chatUserId), limit: 1 });
  const { photos } = await ask().catch(async (e) => {
    if (!(e instanceof Error && /user not found/i.test(e.message))) throw e;
    // Telegram says this until the bot has come across them. Looking them up in
    // the group is enough.
    await botCall("getChatMember", { chat_id: process.env.TELEGRAM_GROUP_ID, user_id: Number(chatUserId) });
    return ask();
  });
  // The smallest is 160 pixels, plenty for an icon.
  const small = photos[0]?.toSorted((a, b) => a.width - b.width)[0];
  return small ? botFile(small.file_id) : null;
}

/** Someone's Telegram picture, or null. Kept for a few hours. */
export function telegramPhoto(chatUserId: string): Promise<ArrayBuffer | null> {
  const now = Date.now();
  const old = kept.get(chatUserId);
  if (old && old.until > now) return old.photo;
  if (kept.size > 500) kept.clear();
  const entry = {
    until: now + KEEP,
    photo: fetchPhoto(chatUserId).catch((e) => {
      console.error("[telegram photo]", e instanceof Error ? e.message : e);
      // Try again soon, not on every page.
      entry.until = Date.now() + 5 * 60_000;
      return null;
    }),
  };
  kept.set(chatUserId, entry);
  return entry.photo;
}
