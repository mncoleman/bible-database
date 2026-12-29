import "server-only";
import webpush from "web-push";
import { db } from "@/lib/db";

type Keys = { publicKey: string; privateKey: string };
let cached: Promise<Keys> | null = null;

/** This site's push keys, made once and shared by every copy of the app. */
export function pushKeys(): Promise<Keys> {
  return (cached ??= (async () => {
    const read = async () =>
      (await db.query<Keys>(`select public_key as "publicKey", private_key as "privateKey" from push_keys`)).rows[0];
    const have = await read();
    if (have) return have;
    const made = webpush.generateVAPIDKeys();
    // If another copy got there first, its keys are the ones to use.
    await db.query("insert into push_keys (public_key, private_key) values ($1, $2) on conflict do nothing", [made.publicKey, made.privateKey]);
    return (await read())!;
  })().catch((e) => {
    cached = null;
    throw e;
  }));
}

export type Device = { endpoint: string; p256dh: string; auth: string };

/** The server posts to this address, so only the browsers' own push services
 *  are accepted. */
const SERVICES = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;

export function parseDevice(v: unknown): Device | null {
  const s = v as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  const { endpoint, keys } = s ?? {};
  if (typeof endpoint !== "string" || endpoint.length > 1000 || !URL.canParse(endpoint)) return null;
  const url = new URL(endpoint);
  if (url.protocol !== "https:" || url.port || !SERVICES.test(url.hostname)) return null;
  const p256dh = keys?.p256dh;
  const auth = keys?.auth;
  if (typeof p256dh !== "string" || !/^[\w-]{80,100}$/.test(p256dh)) return null;
  if (typeof auth !== "string" || !/^[\w-]{16,40}$/.test(auth)) return null;
  return { endpoint, p256dh, auth };
}

/** Shows a notification on each of their devices that has them on. One that
 *  hasn't been opened for as long as a session lasts is signed out by now, and
 *  may be someone else's. */
export async function push(userId: string, text: string, path: string) {
  const { rows } = await db.query<Device>("select endpoint, p256dh, auth from push_subscriptions where user_id = $1 and seen_at > now() - interval '30 days'", [userId]);
  await Promise.all(rows.map((d) => pushTo(d, text, path)));
}

export async function pushTo(d: Device, text: string, path: string) {
  try {
    await webpush.sendNotification(
      { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
      JSON.stringify({ text, path }),
      { vapidDetails: { subject: "https://bible.mncoleman.com", ...(await pushKeys()) }, TTL: 3 * 24 * 3600, timeout: 10_000 }
    );
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    // The browser dropped it: uninstalled, or turned off there.
    if (status === 404 || status === 410) await db.query("delete from push_subscriptions where endpoint = $1", [d.endpoint]);
    else throw e;
  }
}
