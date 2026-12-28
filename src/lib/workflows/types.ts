// Shared by the server and the admin page, so no server-only imports here.

export type PollConfig = {
  chat_id: string;
  test_chat_id: string;
  timezone: string;
  /** "08:00", on the 1st of every month. */
  time: string;
  pin: boolean;
  button_text: string;
  button_url: string;
};

export type AdventReading = { refs: string; title: string };

export type AdventConfig = {
  chat_id: string;
  test_chat_id: string;
  timezone: string;
  /** Every day from start_date until the readings run out. */
  time: string;
  start_date: string;
  show_titles: boolean;
  plans: { name: string; send: boolean; readings: AdventReading[] }[];
};

export type WorkflowKey = "challenge-poll" | "advent-readings";
export const WORKFLOW_KEYS: WorkflowKey[] = ["challenge-poll", "advent-readings"];

export type WorkflowRun = {
  id: string;
  status: "running" | "ok" | "skipped" | "failed";
  detail: string | null;
  started_at: string;
  slot: string;
};

type Base = { enabled: boolean; runs: WorkflowRun[]; preview: string };
export type WorkflowView =
  | (Base & { key: "challenge-poll"; config: PollConfig })
  | (Base & { key: "advent-readings"; config: AdventConfig });

const str = (v: unknown, fallback: string, max = 300) =>
  typeof v === "string" ? v.trim().slice(0, max) : fallback;
const time = (v: unknown, fallback: string) =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fallback;
const zone = (v: unknown, fallback: string) => {
  if (typeof v !== "string") return fallback;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: v });
    return v;
  } catch {
    return fallback;
  }
};
const obj = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;

export function parsePollConfig(v: unknown): PollConfig {
  const o = obj(v);
  return {
    chat_id: str(o.chat_id, "", 40),
    test_chat_id: str(o.test_chat_id, "", 40),
    timezone: zone(o.timezone, "America/New_York"),
    time: time(o.time, "08:00"),
    pin: o.pin !== false,
    button_text: str(o.button_text, "📖 Bible Plan Resources", 60),
    button_url: str(o.button_url, "https://bible.mncoleman.com/resources"),
  };
}

export function parseAdventConfig(v: unknown): AdventConfig {
  const o = obj(v);
  return {
    chat_id: str(o.chat_id, "", 40),
    test_chat_id: str(o.test_chat_id, "", 40),
    timezone: zone(o.timezone, "America/Denver"),
    time: time(o.time, "06:00"),
    start_date: /^\d{4}-\d\d-\d\d$/.test(String(o.start_date)) ? String(o.start_date) : "",
    show_titles: o.show_titles !== false,
    plans: (Array.isArray(o.plans) ? o.plans : []).slice(0, 10).map((p) => {
      const q = obj(p);
      return {
        name: str(q.name, "", 60),
        send: q.send !== false,
        readings: (Array.isArray(q.readings) ? q.readings : []).slice(0, 100).map((r) => {
          const s = obj(r);
          return { refs: str(s.refs, ""), title: str(s.title, "") };
        }),
      };
    }),
  };
}
