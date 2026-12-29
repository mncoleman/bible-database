import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { siteOrigin } from "@/lib/site";

export const dynamic = "force-dynamic";

/** The address their calendar app reads, made the first time it's asked for.
 *  `replace` makes a new one, and the old one stops working. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  if (!rateLimit(`calendar-link:${user.id}`, 60, 3600_000)) {
    return NextResponse.json({ error: "That's a lot at once. Please try again later." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { replace?: unknown } | null;
  const { rows } = await db.query<{ token: string }>(
    `insert into calendar_feeds (user_id, token) values ($1, $2)
     on conflict (user_id) do update set token = case when $3 then excluded.token else calendar_feeds.token end
     returning token`,
    [user.id, randomBytes(24).toString("base64url"), body?.replace === true]
  );
  return NextResponse.json({ url: `${siteOrigin()}/api/calendar/${rows[0].token}.ics` }, { headers: { "Cache-Control": "no-store" } });
}
