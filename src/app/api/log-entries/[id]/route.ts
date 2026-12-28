import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseEntry } from "@/lib/log-entry-input";
import { getSessionUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }
  const { id } = await params;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !UUID.test(id)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  try {
    const { rows: before } = await db.query(
      "select date, start_verse_id, end_verse_id from log_entries where id = $1 and user_id = $2",
      [id, user.id]
    );
    if (!before[0]) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const entry = parseEntry({ ...before[0], ...body });
    if (!entry) return NextResponse.json({ error: "That reading isn't valid." }, { status: 400 });
    const { rows } = await db.query(
      `update log_entries set date = $3, start_verse_id = $4, end_verse_id = $5
       where id = $1 and user_id = $2 returning *`,
      [id, user.id, entry.date, entry.start_verse_id, entry.end_verse_id]
    );
    if (!rows[0]) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(rows[0]);
  } catch (e) {
    console.error("[log-entries] update", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "That didn't save. Please try again." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { rowCount } = await db.query(
    "delete from log_entries where id = $1 and user_id = $2",
    [id, user.id]
  );
  if (rowCount === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
