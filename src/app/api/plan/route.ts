import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/server";
import Bible from "@/lib/bible/bible";
import { buildPlan, CHAPTERS, countsFrom, parseConfig, toIso } from "@/lib/plan/plan";

export const dynamic = "force-dynamic";

const unauthenticated = () =>
  NextResponse.json({ error: "unauthenticated" }, { status: 401 });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthenticated();
  const { rows } = await db.query("select config from reading_plans where user_id = $1", [user.id]);
  return NextResponse.json({ config: parseConfig(rows[0]?.config) });
}

export async function PUT(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthenticated();
  const body = (await request.json().catch(() => null)) as {
    config?: unknown;
    setGoal?: unknown;
  } | null;
  const config = parseConfig(body?.config);
  if (!config) return NextResponse.json({ error: "That plan isn't valid." }, { status: 400 });

  const plan = buildPlan(config);
  if (!plan.days.length) {
    return NextResponse.json({ error: "That plan has no reading days." }, { status: 400 });
  }
  const client = await db.connect();
  try {
    await client.query("begin");
    await client.query(
      `insert into reading_plans (user_id, config) values ($1, $2)
       on conflict (user_id) do update set config = excluded.config, updated_at = now()`,
      [user.id, JSON.stringify(config)]
    );
    if (body?.setGoal === true) {
      const verses = plan.all.reduce((s, x) => {
        const { b, c } = CHAPTERS[x];
        return s + Bible.getChapterVerseCount(b + 1, c);
      }, 0);
      await client.query(
        `insert into user_settings (user_id, daily_verse_count_goal, look_back_date, goal_end_date)
         values ($1, $2, $3, $4)
         on conflict (user_id) do update set
           daily_verse_count_goal = excluded.daily_verse_count_goal,
           look_back_date = excluded.look_back_date,
           goal_end_date = excluded.goal_end_date`,
        [user.id, Math.ceil(verses / plan.days.length), toIso(countsFrom(config)), toIso(config.end)]
      );
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    console.error("[plan] save failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Your plan could not be saved." }, { status: 500 });
  } finally {
    client.release();
  }
  return NextResponse.json({ config });
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return unauthenticated();
  await db.query("delete from reading_plans where user_id = $1", [user.id]);
  return NextResponse.json({ ok: true });
}
