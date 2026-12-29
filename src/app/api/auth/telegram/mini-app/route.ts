import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { SESSION_COOKIE, SESSION_COOKIE_OPTIONS, signSession } from "@/lib/auth/session";
import { signInWithTelegram } from "@/lib/auth/telegram-members";
import { cleanText } from "@/lib/public-forms";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { verifyMiniApp } from "@/lib/telegram-mini-app";

export const dynamic = "force-dynamic";

/** Signs in someone who opened the site as Bible Bot's Mini App. */
export async function POST(request: Request) {
  // Never swaps accounts: a link could carry someone else's sign-in.
  if (await getSessionUser()) return NextResponse.json({ already: true });
  if (!rateLimit(`mini-app:${clientIp(request)}`, 60, 3600_000)) {
    return NextResponse.json({ error: "too_many_tries" }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { initData?: unknown } | null;
  const person = typeof body?.initData === "string" ? verifyMiniApp(body.initData) : null;
  if (!person) return NextResponse.json({ error: "invalid_id_token" }, { status: 401 });

  const name = cleanText(person.name, 80);
  const result = await signInWithTelegram({ ...person, telegramId: null, name });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 403 });

  const response = NextResponse.json({ name, isNew: result.isNew });
  response.cookies.set(
    SESSION_COOKIE,
    await signSession({ id: result.user.id, email: result.user.email ?? "" }),
    SESSION_COOKIE_OPTIONS
  );
  return response;
}
