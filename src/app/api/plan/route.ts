import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/server";
import { buildPlan, parseConfig } from "@/lib/plan/plan";
import { startDuePlan, stopPlan } from "@/lib/plan/schedule";
import { loadPlans, savePlan } from "@/lib/plan/store";

export const dynamic = "force-dynamic";

const unauthenticated = () =>
  NextResponse.json({ error: "unauthenticated" }, { status: 401 });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthenticated();
  await startDuePlan(user.id);
  await loadPlans();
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
  await loadPlans();
  const config = parseConfig(body?.config);
  if (!config) return NextResponse.json({ error: "That plan isn't valid." }, { status: 400 });

  const plan = buildPlan(config);
  if (!plan.days.length) {
    return NextResponse.json({ error: "That plan has no reading days." }, { status: 400 });
  }
  const client = await db.connect();
  try {
    await client.query("begin");
    await savePlan(client, user.id, config, body?.setGoal === true);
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
  return NextResponse.json({ config: await stopPlan(user.id) });
}
