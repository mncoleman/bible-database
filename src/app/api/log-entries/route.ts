import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { MAX_ENTRIES, parseEntry } from "@/lib/log-entry-input";
import { getSessionUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }
  const { rows } = await db.query(
    "select * from log_entries where user_id = $1 order by date desc, created_at desc",
    [user.id]
  );
  return NextResponse.json(rows);
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  const entry = parseEntry(await request.json().catch(() => null));
  if (!entry) return NextResponse.json({ error: "That reading isn't valid." }, { status: 400 });

  try {
    const { rows } = await db.query(
      `insert into log_entries (user_id, date, start_verse_id, end_verse_id)
       select $1::uuid, $2::date, $3::int, $4::int
       where (select count(*) from log_entries where user_id = $1) < ${MAX_ENTRIES}
       returning *`,
      [user.id, entry.date, entry.start_verse_id, entry.end_verse_id]
    );
    if (!rows[0]) return NextResponse.json({ error: "Your reading log is full." }, { status: 400 });
    return NextResponse.json(rows[0], { status: 201 });
  } catch (e) {
    console.error("[log-entries] insert", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "That didn't save. Please try again." }, { status: 500 });
  }
}
