import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { telegramPhoto } from "@/lib/telegram-photo";

export const dynamic = "force-dynamic";

/** The signed-in person's own Telegram picture. Empty when there isn't one, or
 *  they don't let Bible Bot see it. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return new Response(null, { status: 401 });
  const { rows } = await db.query<{ chat: string | null }>(
    "select chat_user_id as chat from telegram_identities where user_id = $1",
    [user.id]
  );
  const photo = rows[0]?.chat ? await telegramPhoto(rows[0].chat) : null;
  const headers = { "Cache-Control": "private, max-age=3600" };
  if (!photo) return new Response(null, { status: 204, headers });
  return new Response(photo, { headers: { ...headers, "Content-Type": "image/jpeg" } });
}
