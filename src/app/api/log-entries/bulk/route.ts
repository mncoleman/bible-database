import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { MAX_ENTRIES, parseEntry, type EntryInput } from "@/lib/log-entry-input";
import { rateLimit } from "@/lib/rate-limit";
import { getSessionUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { entries?: unknown } | null;
  const raw = body?.entries;
  if (!Array.isArray(raw) || raw.length === 0) {
    return NextResponse.json({ error: "No entries" }, { status: 400 });
  }
  // Marking a plan day as read comes through here too, a few rows at a time.
  const small = raw.length <= 50;
  if (!rateLimit(`bulk-${small ? "small" : "large"}:${user.id}`, small ? 1000 : 60, 3600_000)) {
    return NextResponse.json({ error: "That's a lot at once. Wait an hour and try again." }, { status: 429 });
  }
  if (raw.length > 10_000) {
    return NextResponse.json({ error: "Import up to 10,000 readings at a time." }, { status: 400 });
  }
  const entries: EntryInput[] = [];
  for (const [i, v] of raw.entries()) {
    const entry = parseEntry(v);
    if (!entry) {
      return NextResponse.json({ error: `Reading ${i + 1} isn't valid. Nothing was saved.` }, { status: 400 });
    }
    entries.push(entry);
  }

  const client = await db.connect();
  try {
    await client.query("begin");
    // Locks the account's row so two imports at once can't both slip under.
    await client.query("select 1 from users where id = $1 for update", [user.id]);
    const { rows: have } = await client.query<{ n: number }>(
      "select count(*)::int as n from log_entries where user_id = $1",
      [user.id]
    );
    if (have[0].n + entries.length > MAX_ENTRIES) {
      await client.query("rollback");
      return NextResponse.json({ error: "That would be more readings than one log can hold." }, { status: 400 });
    }
    let inserted = 0;
    const batchSize = 500;
    for (let i = 0; i < entries.length; i += batchSize) {
      const batch = entries.slice(i, i + batchSize);
      const values: unknown[] = [user.id];
      const tuples = batch.map((e) => {
        values.push(e.date, e.start_verse_id, e.end_verse_id);
        const n = values.length;
        return `($1, $${n - 2}, $${n - 1}, $${n})`;
      });
      await client.query(
        `insert into log_entries (user_id, date, start_verse_id, end_verse_id)
         values ${tuples.join(", ")}`,
        values
      );
      inserted += batch.length;
    }
    await client.query("commit");
    return NextResponse.json({ inserted }, { status: 201 });
  } catch (e) {
    await client.query("rollback");
    console.error("[log-entries] bulk", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "That didn't save. Please try again." }, { status: 500 });
  } finally {
    client.release();
  }
}
