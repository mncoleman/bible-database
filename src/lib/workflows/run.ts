import { randomUUID } from "crypto";
import { ADMIN_EMAIL } from "@/lib/admin";
import { db } from "@/lib/db";
import { dateOf, fromIso, toIso } from "@/lib/plan/plan";
import { startDuePlans } from "@/lib/plan/schedule";
import { loadPlans } from "@/lib/plan/store";
import { push } from "@/lib/push";
import { sendReminders } from "@/lib/reminders";
import {
  NotSent,
  botCall,
  escapeHtml,
  notifyAdmin,
  type TelegramMessage,
} from "@/lib/telegram-bot";
import { adventMessage, pollMessage, zonedNow } from "./messages";
import { parseAdventConfig, parsePollConfig, type WorkflowKey } from "./types";

type Row = {
  key: WorkflowKey;
  enabled: boolean;
  enabled_at: Date | null;
  config: unknown;
  state: { message_id?: number; chat_id?: string };
};

type Outcome = { status: "ok" | "skipped"; detail: string };

/** How late a post may still go out, e.g. after a restart. */
const GRACE_MINUTES = 180;

/** How long a scheduled post keeps trying when Telegram can't be reached. */
const RETRY_MINUTES = 10;

export const WORKFLOW_NAMES: Record<WorkflowKey, string> = {
  "challenge-poll": "Monthly challenge poll",
  "advent-readings": "Advent readings",
};

async function runPoll(row: Row, test: boolean, now: Date): Promise<Outcome> {
  const c = parsePollConfig(row.config);
  const chat = test ? c.test_chat_id : c.chat_id;
  if (!chat) throw new Error(`No ${test ? "test " : ""}chat ID is set`);
  await loadPlans();
  const { question, options } = pollMessage(zonedNow(c.timezone, now).day);
  const sent = await botCall<TelegramMessage>("sendPoll", {
    chat_id: chat,
    question: test ? `TEST: ${question}` : question,
    options: options.map((text) => ({ text })),
    is_anonymous: false,
    allows_multiple_answers: false,
    ...(c.button_text && c.button_url
      ? { reply_markup: { inline_keyboard: [[{ text: c.button_text, url: c.button_url }]] } }
      : {}),
  });
  if (test) return { status: "ok", detail: "Test poll sent." };

  // Save the new message before touching pins, so a pin problem can't lose it.
  await db.query("update workflows set state = $2 where key = $1", [
    row.key,
    JSON.stringify({ message_id: sent.message_id, chat_id: chat }),
  ]);
  if (!c.pin) return { status: "ok", detail: "Poll sent." };
  const problems: string[] = [];
  await botCall("pinChatMessage", { chat_id: chat, message_id: sent.message_id }).catch(
    (e: Error) => problems.push(e.message)
  );
  if (row.state.message_id && !problems.length) {
    await botCall("unpinChatMessage", {
      chat_id: row.state.chat_id ?? chat,
      message_id: row.state.message_id,
    }).catch((e: Error) => problems.push(e.message));
  }
  return {
    status: "ok",
    detail: problems.length
      ? `Poll sent, but pinning had a problem: ${problems.join("; ")}`
      : "Poll sent and pinned.",
  };
}

async function runAdvent(row: Row, test: boolean, now: Date): Promise<Outcome> {
  const c = parseAdventConfig(row.config);
  const chat = test ? c.test_chat_id : c.chat_id;
  if (!chat) throw new Error(`No ${test ? "test " : ""}chat ID is set`);
  let message = adventMessage(c, zonedNow(c.timezone, now).day);
  if (message.text === null && test) {
    // Out of season, a test shows day 1.
    message = adventMessage({ ...c, start_date: toIso(zonedNow(c.timezone, now).day) }, zonedNow(c.timezone, now).day);
  }
  if (message.text === null) return { status: "skipped", detail: message.reason };
  await botCall("sendMessage", {
    chat_id: chat,
    text: test ? `TEST\n\n${message.text}` : message.text,
  });
  return {
    status: "ok",
    detail: test ? "Test message sent." : `Day ${message.day} of ${message.total} sent.`,
  };
}

/** Claims the slot, runs the workflow and records what happened. Returns null
 *  if the slot was already taken. With `retry`, a post that never reached
 *  Telegram gives the slot back, and the next tick of either copy tries again. */
async function execute(
  row: Row,
  slot: string,
  test: boolean,
  now: Date,
  retry = false
): Promise<WorkflowResult | null> {
  const { rows } = await db.query<{ id: string }>(
    `insert into workflow_runs (workflow_key, slot) values ($1, $2)
     on conflict do nothing returning id`,
    [row.key, slot]
  );
  if (!rows[0]) return null;
  let result: WorkflowResult;
  try {
    // A harmless call first: whatever goes wrong with it, nothing was posted.
    if (retry) {
      await botCall("getMe", {}).catch((e: Error) => {
        throw new NotSent(e.message);
      });
    }
    result = await (row.key === "challenge-poll" ? runPoll : runAdvent)(row, test, now);
  } catch (e) {
    result = { status: "failed", detail: e instanceof Error ? e.message : String(e) };
    if (retry && e instanceof NotSent) {
      await db.query("delete from workflow_runs where id = $1", [rows[0].id]);
      console.warn(`[workflow] ${row.key} ${slot}: ${result.detail}, trying again`);
      return null;
    }
  }
  await db.query("update workflow_runs set status = $2, detail = $3 where id = $1", [
    rows[0].id,
    result.status,
    result.detail,
  ]);
  await db.query(
    `delete from workflow_runs where workflow_key = $1 and id not in
       (select id from workflow_runs where workflow_key = $1 order by id desc limit 100)`,
    [row.key]
  );
  return result;
}

export type WorkflowResult = { status: "ok" | "skipped" | "failed"; detail: string };

/** Run now or send a test, from the admin page. */
export async function runManually(key: WorkflowKey, test: boolean): Promise<WorkflowResult> {
  const { rows } = await db.query<Row>("select * from workflows where key = $1", [key]);
  if (!rows[0]) throw new Error("Unknown workflow");
  return (await execute(rows[0], `${test ? "test" : "manual"}-${randomUUID()}`, test, new Date()))!;
}

/** When a workflow is due today, or null. `late` finds one whose time passed
 *  too long ago to still send. */
export function dueSlot(
  row: Pick<Row, "key" | "enabled_at" | "config">,
  now = new Date(),
  late = false,
  within = GRACE_MINUTES
): string | null {
  const c =
    row.key === "challenge-poll" ? parsePollConfig(row.config) : parseAdventConfig(row.config);
  const { day, minutes } = zonedNow(c.timezone, now);
  const [h, m] = c.time.split(":").map(Number);
  const minutesLate = minutes - (h * 60 + m);
  if (minutesLate < 0 || minutesLate > within !== late) return null;
  // Turning a workflow on after its time has passed waits for the next one.
  const dueAt = now.getTime() - minutesLate * 60_000;
  if (!row.enabled_at || dueAt < row.enabled_at.getTime() - 60_000) return null;
  if (row.key === "challenge-poll" && dateOf(day).d !== 1) return null;
  if (row.key === "advent-readings" && adventMessage(parseAdventConfig(c), day).text === null) return null;
  return toIso(day);
}

/** Tells the owner a post needs a look: on their devices, and through Bible Bot,
 *  which keeps trying because Telegram may be what's down. */
async function alertOwner(key: WorkflowKey, what: string, detail: string) {
  const name = WORKFLOW_NAMES[key];
  const toDevices = async () => {
    const { rows } = await db.query<{ id: string }>("select id from users where lower(email) = lower($1)", [ADMIN_EMAIL]);
    if (rows[0]) await push(rows[0].id, `${name} ${what}. ${detail}`, "/settings/workflows");
  };
  const toTelegram = async () => {
    for (let left = 20; ; left--) {
      try {
        return await notifyAdmin(`<b>${name}</b> ${what}\n\n${escapeHtml(detail)}`);
      } catch (e) {
        if (!left) throw e;
        await new Promise((r) => setTimeout(r, 30_000));
      }
    }
  };
  const failed = (e: unknown) => console.error("[workflow] alert failed", e instanceof Error ? e.message : e);
  void toTelegram().catch(failed);
  await toDevices().catch(failed);
}

/** A copy that stopped halfway through a post can't report it, so this does. */
async function reportUnfinished() {
  const { rows } = await db.query<{ workflow_key: WorkflowKey; detail: string }>(
    `update workflow_runs set status = 'failed',
       detail = 'The app stopped while sending it, so it may or may not have gone out. Check the group before posting again.'
     where status = 'running' and started_at < now() - interval '5 minutes'
     returning workflow_key, detail`
  );
  for (const r of rows) await alertOwner(r.workflow_key, "may not have gone out", r.detail);
}

/** Says so once when an enabled workflow won't post: its time was missed, or
 *  its readings are over and need new dates. */
async function reportSilence(row: Row, now: Date) {
  let slot = dueSlot(row, now, true);
  let detail = "Today's time had already passed, so the message wasn't sent. You can send it from the Workflows page.";
  if (!slot && row.key === "advent-readings") {
    const c = parseAdventConfig(row.config);
    const start = fromIso(c.start_date);
    const { day } = zonedNow(c.timezone, now);
    const ended = adventMessage(c, day);
    // Late October, in time to set up the next one.
    if (start !== null && day - start > 330 && ended.text === null) {
      slot = `ended-${c.start_date}`;
      detail = `${ended.reason} Set a new start date and readings, or turn it off.`;
    }
  }
  if (!slot) return;
  const { rows } = await db.query(
    `insert into workflow_runs (workflow_key, slot, status, detail) values ($1, $2, 'skipped', $3)
     on conflict do nothing returning id`,
    [row.key, slot, detail]
  );
  if (!rows[0]) return;
  await alertOwner(row.key, "didn't go out", detail);
}

export async function tick(now = new Date()): Promise<void> {
  await startDuePlans().catch((e) => console.error("[plan schedule]", e instanceof Error ? e.message : e));
  await reportUnfinished();
  const { rows } = await db.query<Row>("select * from workflows where enabled");
  for (const row of rows) {
    await reportSilence(row, now);
    const slot = dueSlot(row, now);
    if (!slot) continue;
    const result = await execute(row, slot, false, now, !!dueSlot(row, now, false, RETRY_MINUTES));
    if (!result) continue;
    console.log(`[workflow] ${row.key} ${slot}: ${result.status} ${result.detail}`);
    if (result.status === "failed" || result.detail.includes("problem")) {
      await alertOwner(row.key, result.status === "failed" ? "didn't go out" : "needs a look", result.detail);
    }
  }
}

let started = false;

export function startScheduler() {
  if (started) return;
  started = true;
  let busy = false;
  const beat = async () => {
    if (busy) return;
    busy = true;
    try {
      await tick();
    } catch (e) {
      console.error("[workflow] tick failed", e instanceof Error ? e.message : e);
    }
    try {
      await sendReminders();
    } catch (e) {
      console.error("[reminders]", e instanceof Error ? e.message : e);
    } finally {
      busy = false;
    }
  };
  setInterval(beat, 30_000).unref();
  void beat();
  console.log("[workflow] scheduler running");
}
