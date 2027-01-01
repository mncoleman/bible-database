import { createHash } from "crypto";
import { getSessionUser } from "@/lib/auth/server";
import { photoChatId } from "@/lib/social/store";
import { telegramPhoto } from "@/lib/telegram-photo";

export const dynamic = "force-dynamic";

/** The Telegram picture of someone whose name you can see. Empty when there
 *  isn't one, they don't let Bible Bot see it, or they aren't yours to see. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  // Asked again every time, so it's gone once someone stops sharing.
  const headers = { "Cache-Control": "private, no-cache" };
  const user = await getSessionUser();
  if (!user) return new Response(null, { status: 401, headers });
  const { id } = await params;
  const chat = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ? await photoChatId(user.id, id) : null;
  const photo = chat ? await telegramPhoto(chat) : null;
  if (!photo) return new Response(null, { status: 204, headers });
  const etag = `"${createHash("sha256").update(new Uint8Array(photo)).digest("base64url")}"`;
  if (request.headers.get("if-none-match")?.replace(/^W\//, "") === etag) return new Response(null, { status: 304, headers: { ...headers, ETag: etag } });
  return new Response(photo, { headers: { ...headers, ETag: etag, "Content-Type": "image/jpeg" } });
}
