import { CHAPTERS, parseConfig, type PlanConfig } from "./plan";

/* What this browser keeps for someone without an account. */

export type Local = { cur: string | null; plans: Record<string, { cfg: PlanConfig; done: number[] }> };
const STORE = "va-plan";

export function loadLocal(): Local {
  const out: Local = { cur: null, plans: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? "null");
    for (const [k, v] of Object.entries((raw?.plans ?? {}) as Local["plans"])) {
      const cfg = parseConfig(v?.cfg);
      if (!cfg || cfg.k !== k) continue;
      const done = Array.isArray(v.done) ? v.done.filter((x) => CHAPTERS[x]) : [];
      out.plans[k] = { cfg, done };
    }
    if (typeof raw?.cur === "string" && out.plans[raw.cur]) out.cur = raw.cur;
  } catch {
    // Unreadable or blocked storage: start fresh.
  }
  return out;
}

export function saveLocal(v: Local) {
  try {
    localStorage.setItem(STORE, JSON.stringify(v));
  } catch {
    // Private browsing: the plan still works until the tab closes.
  }
}

/* The plan to save once they're signed in. `asked` means they pressed the
   button for it, rather than only choosing a plan. */
const KEPT = "plan-to-save";
const KEPT_DAYS = 60;
/** After this, someone else may be signing in here, so it's only offered. */
const ASKED_DAYS = 1;
export type Kept = { cfg: PlanConfig; asked: boolean };

export function keepPlan(cfg: PlanConfig, asked: boolean) {
  try {
    localStorage.setItem(KEPT, JSON.stringify({ cfg, asked, at: Date.now() }));
  } catch {}
}

export function keptPlan(): Kept | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEPT) ?? "null");
    if (!raw || !(Date.now() - raw.at < KEPT_DAYS * 864e5)) return null;
    const cfg = parseConfig(raw.cfg);
    return cfg && { cfg, asked: raw.asked === true && Date.now() - raw.at < ASKED_DAYS * 864e5 };
  } catch {
    return null;
  }
}

export function forgetKeptPlan() {
  try {
    localStorage.removeItem(KEPT);
  } catch {}
}
