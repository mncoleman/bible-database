import "server-only";
import { Client } from "pg";
import { db } from "@/lib/db";

// Two copies of the app can run at once, so news travels through Postgres
// instead of this process's memory. Only "look again" is sent, never what it's
// about: the app then asks for its notices the usual, checked way.
const CHANNEL = "notices";

type Wake = { look: () => void; close: () => void };
type Hub = { open: Map<string, Set<Wake>>; listening: boolean };
const g = globalThis as unknown as { liveHub?: Hub };
const hub: Hub = (g.liveHub ??= { open: new Map(), listening: false });

async function listen() {
  if (hub.listening) return;
  hub.listening = true;
  // LISTEN needs a connection of its own, outside the pool.
  const client: Client = new Client({ connectionString: process.env.DATABASE_URL, keepAlive: true });
  let ended = false;
  const again = () => {
    if (ended) return;
    ended = true;
    hub.listening = false;
    client.end().catch(() => {});
    if (hub.open.size) setTimeout(() => void listen(), 5000).unref();
  };
  client.on("error", again);
  client.on("end", again);
  client.on("notification", (m) => hub.open.get(m.payload ?? "")?.forEach((w) => w.look()));
  try {
    await client.connect();
    await client.query(`listen ${CHANNEL}`);
    // Anything sent while there was no connection was missed.
    hub.open.forEach((set) => set.forEach((w) => w.look()));
  } catch (e) {
    console.error("[live]", e instanceof Error ? e.message : e);
    again();
  }
}

const MOST = 10;

/** Calls `look` when there's something new for this person. Returns a way to
 *  stop. Past ten at once, the oldest is closed: it was probably left behind. */
export function subscribe(userId: string, look: () => void, close: () => void = () => {}): () => void {
  const wake: Wake = { look, close };
  const set = hub.open.get(userId) ?? new Set<Wake>();
  hub.open.set(userId, set.add(wake));
  if (set.size > MOST) {
    const oldest = set.values().next().value!;
    set.delete(oldest);
    oldest.close();
  }
  void listen();
  return () => {
    set.delete(wake);
    if (!set.size && hub.open.get(userId) === set) hub.open.delete(userId);
  };
}

/** Wakes every open copy of the app this person has. */
export function announce(userId: string) {
  db.query("select pg_notify($1, $2)", [CHANNEL, userId]).catch((e) =>
    console.error("[live]", e instanceof Error ? e.message : e)
  );
}
