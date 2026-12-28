"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { loadPlans } from "@/lib/plan/store";
import { adventMessage, pollMessage, zonedNow } from "@/lib/workflows/messages";
import { runManually } from "@/lib/workflows/run";
import {
  WORKFLOW_KEYS,
  parseAdventConfig,
  parsePollConfig,
  type WorkflowKey,
  type WorkflowRun,
  type WorkflowView,
} from "@/lib/workflows/types";

type Result = { ok: boolean; message: string };

const known = (key: string): key is WorkflowKey =>
  (WORKFLOW_KEYS as string[]).includes(key);

export async function listWorkflows(): Promise<WorkflowView[]> {
  await requireAdmin();
  await loadPlans();
  const { rows } = await db.query<{ key: WorkflowKey; enabled: boolean; config: unknown }>(
    "select key, enabled, config from workflows"
  );
  const { rows: runs } = await db.query<WorkflowRun & { workflow_key: string }>(
    `select id, workflow_key, slot, status, detail, started_at from (
       select *, row_number() over (partition by workflow_key order by id desc) n from workflow_runs
     ) r where n <= 8 order by id desc`
  );
  return WORKFLOW_KEYS.flatMap((key): WorkflowView[] => {
    const row = rows.find((r) => r.key === key);
    if (!row) return [];
    const base = {
      enabled: row.enabled,
      runs: runs
        .filter((r) => r.workflow_key === key)
        .map((r) => ({ ...r, started_at: new Date(r.started_at).toISOString() })),
    };
    if (key === "challenge-poll") {
      const config = parsePollConfig(row.config);
      const p = pollMessage(zonedNow(config.timezone).day);
      return [{ ...base, key, config, preview: `${p.question}\n\n${p.options.join("\n")}` }];
    }
    const config = parseAdventConfig(row.config);
    const m = adventMessage(config, zonedNow(config.timezone).day);
    return [{ ...base, key, config, preview: m.text === null ? m.reason : m.text }];
  });
}

export async function saveWorkflow(key: string, config: unknown): Promise<Result> {
  await requireAdmin();
  if (!known(key)) return { ok: false, message: "Unknown workflow" };
  const clean = key === "challenge-poll" ? parsePollConfig(config) : parseAdventConfig(config);
  if ("button_url" in clean && clean.button_url && !/^https:\/\//.test(clean.button_url)) {
    return { ok: false, message: "The button link has to start with https://" };
  }
  await db.query("update workflows set config = $2 where key = $1", [key, JSON.stringify(clean)]);
  revalidatePath("/settings/workflows");
  return { ok: true, message: "Saved" };
}

export async function setWorkflowEnabled(key: string, enabled: boolean): Promise<Result> {
  await requireAdmin();
  if (!known(key)) return { ok: false, message: "Unknown workflow" };
  const { rows } = await db.query<{ config: { chat_id?: string } }>(
    "select config from workflows where key = $1",
    [key]
  );
  if (enabled && !rows[0]?.config.chat_id) {
    return { ok: false, message: "Add and save a chat ID first." };
  }
  await db.query(
    "update workflows set enabled = $2, enabled_at = case when $2 then now() else null end where key = $1 and enabled <> $2",
    [key, enabled]
  );
  revalidatePath("/settings/workflows");
  return { ok: true, message: enabled ? "Turned on" : "Turned off" };
}

export async function runWorkflow(key: string, test: boolean): Promise<Result> {
  await requireAdmin();
  if (!known(key)) return { ok: false, message: "Unknown workflow" };
  const r = await runManually(key, test);
  revalidatePath("/settings/workflows");
  return { ok: r.status === "ok", message: r.detail };
}
