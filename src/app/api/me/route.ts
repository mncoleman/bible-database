import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { isAdminEmail } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    const response = NextResponse.json({ error: "unauthenticated" }, { status: 401 });
    // An ended session would otherwise keep opening pages that can't load. Only
    // if one was sent: a slow answer must not wipe a sign-in that just finished.
    if (request.cookies.has(SESSION_COOKIE)) response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  }
  const { rows } = await db.query<{ name: string | null; telegram: boolean }>(
    `select coalesce(nullif(s.display_name, ''), nullif(u.name, '')) as name,
            exists (select 1 from telegram_identities t where t.user_id = u.id) as telegram
     from users u left join user_settings s on s.user_id = u.id where u.id = $1`,
    [user.id]
  );
  return NextResponse.json({
    id: user.id,
    email: user.email,
    name: rows[0]?.name ?? "",
    hasTelegram: rows[0]?.telegram ?? false,
    isAdmin: isAdminEmail(user.email),
  });
}
