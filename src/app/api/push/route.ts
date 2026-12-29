import { after, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { parseDevice, pushKeys, pushTo } from "@/lib/push";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const DEVICES_MAX = 10;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  if (!(await getSessionUser())) return json({ error: "unauthenticated" }, 401);
  return json({ key: (await pushKeys()).publicKey });
}

/** `check` asks whether this device is on for this account, and notes that it's
 *  still in use. `subscription` turns it on. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return json({ error: "unauthenticated" }, 401);
  const body = (await request.json().catch(() => null)) as { check?: unknown; subscription?: unknown; quiet?: unknown } | null;
  if (typeof body?.check === "string") {
    const { rowCount } = await db.query("update push_subscriptions set seen_at = now() where endpoint = $1 and user_id = $2", [body.check, user.id]);
    return json({ on: !!rowCount });
  }
  const device = parseDevice(body?.subscription);
  if (!device) return json({ error: "This browser's notifications aren't supported." }, 400);
  if (!rateLimit(`push:${user.id}`, 20, 3600_000)) return json({ error: "That's a lot at once. Please try again later." }, 429);
  // A device belongs to whoever turned it on last.
  await db.query(
    `insert into push_subscriptions (endpoint, user_id, p256dh, auth) values ($1, $2, $3, $4)
     on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, seen_at = now()`,
    [device.endpoint, user.id, device.p256dh, device.auth]
  );
  await db.query(
    `delete from push_subscriptions where user_id = $1 and endpoint not in
       (select endpoint from push_subscriptions where user_id = $1 order by seen_at desc limit ${DEVICES_MAX})`,
    [user.id]
  );
  if (body?.quiet !== true) after(() =>
    pushTo(device, "Notifications are on for this device.", "/settings#notifications").catch((e) =>
      console.error("[push]", e instanceof Error ? e.message : e)
    )
  );
  return json({ on: true });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return json({ error: "unauthenticated" }, 401);
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  await db.query("delete from push_subscriptions where endpoint = $1 and user_id = $2", [String(body?.endpoint ?? ""), user.id]);
  return json({ on: false });
}
