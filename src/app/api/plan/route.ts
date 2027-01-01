import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/server";
import { buildPlan, parseConfig, planId, storedConfig, type PlanConfig } from "@/lib/plan/plan";
import { parseQueue, startDuePlan, stopPlan } from "@/lib/plan/schedule";
import { loadPlans, savePlan } from "@/lib/plan/store";

export const dynamic = "force-dynamic";

const unauthenticated = () =>
  NextResponse.json({ error: "unauthenticated" }, { status: 401 });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthenticated();
  // Never in the way of the plan itself. The scheduler tries again too.
  await startDuePlan(user.id).catch((e) => console.error("[plan schedule]", e instanceof Error ? e.message : e));
  await loadPlans();
  const { rows } = await db.query("select config from reading_plans where user_id = $1", [user.id]);
  return NextResponse.json({ config: storedConfig(rows[0]?.config) });
}

export async function PUT(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthenticated();
  const body = (await request.json().catch(() => null)) as {
    config?: unknown;
    setGoal?: unknown;
    was?: unknown;
  } | null;
  await loadPlans();
  const config = parseConfig(body?.config);
  if (!config) return NextResponse.json({ error: "That plan isn't valid." }, { status: 400 });

  const plan = buildPlan(config);
  if (!plan.days.length) {
    return NextResponse.json({ error: "That plan has no reading days." }, { status: 400 });
  }
  let saved: PlanConfig;
  const client = await db.connect();
  try {
    await client.query("begin");
    const { rows } = await client.query("select config, queue from reading_plans where user_id = $1 for update", [user.id]);
    // A page left open can still show a plan that a scheduled one has replaced.
    if (body?.was !== undefined && body.was !== planId(parseConfig(rows[0]?.config))) {
      await client.query("rollback");
      return NextResponse.json({ error: "Your plan changed since this page opened. Here it is now." }, { status: 409 });
    }
    saved = await savePlan(client, user.id, config, body?.setGoal === true);
    // One lined up for before this plan would end it before it began.
    const queue = parseQueue(rows[0]?.queue);
    const after = queue.filter((c) => c.start > config.start);
    if (after.length < queue.length) await client.query("update reading_plans set queue = $2 where user_id = $1", [user.id, JSON.stringify(after)]);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    console.error("[plan] save failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Your plan could not be saved." }, { status: 500 });
  } finally {
    client.release();
  }
  return NextResponse.json({ config: saved });
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return unauthenticated();
  return NextResponse.json({ config: await stopPlan(user.id) });
}
