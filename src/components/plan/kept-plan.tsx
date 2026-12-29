"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useMe } from "@/hooks/use-me";
import { useUserSettings } from "@/hooks/use-user-settings";
import { api } from "@/lib/api";
import { forgetKeptPlan, keepPlan, keptPlan, loadLocal, saveLocal } from "@/lib/plan/device";
import { chaptersRead, countsFrom, entriesFor, localToday, planTitle, toHash, toIso, type PlanConfig } from "@/lib/plan/plan";

const noop = () => () => {};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Says the plan they chose is coming along. In the request form it also goes
 *  with the request, because the email that answers it may be opened on another
 *  device. When signing in it only shows for a plan they asked to save. */
export function KeptPlanNote({ field = false }: { field?: boolean }) {
  const read = (show: (cfg: PlanConfig) => string) => () => {
    const kept = keptPlan();
    return kept && (field || kept.asked) ? show(kept.cfg) : "";
  };
  // Strings, so they're the same value on every render.
  const hash = useSyncExternalStore(noop, read(toHash), () => "");
  const title = useSyncExternalStore(noop, read(planTitle), () => "");
  if (!hash) return null;
  return (
    <>
      <p className="rounded-lg border border-foreground/15 bg-foreground/5 px-3 py-2 text-sm">
        <span className="font-medium">{title}</span> will be saved to your account.
      </p>
      {field && <input type="hidden" name="plan" value={hash} />}
    </>
  );
}

async function save(cfg: PlanConfig) {
  const settings = await api<{ goal_end_date?: string | null } | null>("/api/settings");
  // Dates and a goal they set themselves stay.
  await api("/api/plan", { method: "PUT", body: JSON.stringify({ config: cfg, setGoal: !settings?.goal_end_date }) });
}

/** Logs what was ticked off on this device before signing in. */
async function bringProgress(cfg: PlanConfig) {
  const local = loadLocal();
  const done = local.plans[cfg.k]?.done ?? [];
  if (done.length && localToday() >= cfg.start) {
    const log = await api<Parameters<typeof chaptersRead>[0]>("/api/log-entries");
    const read = chaptersRead(log, countsFrom(cfg));
    const entries = entriesFor(done.filter((x) => !read.has(x)), toIso(localToday()));
    if (entries.length) await api("/api/log-entries/bulk", { method: "POST", body: JSON.stringify({ entries }) });
  }
  delete local.plans[cfg.k];
  saveLocal({ cur: null, plans: local.plans });
}

/** Once someone signs in, saves the plan they asked to save while signed out.
 *  One that was only looked at is offered instead: on a shared device it may
 *  be someone else's. */
export function KeptPlanSync() {
  const { data: me } = useMe();
  const router = useRouter();
  const qc = useQueryClient();
  const { data: settings } = useUserSettings();
  const toured = settings?.guide_done === true;
  const tried = useRef(false);

  useEffect(() => {
    if (!me || settings === undefined || tried.current) return;
    const kept = keptPlan();
    // The first-time tour covers the page, so a question waits until it's done.
    if (!kept || (!kept.asked && !toured)) return;
    tried.current = true;
    // Taken first, so two open tabs can't both save it.
    forgetKeptPlan();
    const { cfg, asked } = kept;
    const saved = () => {
      for (const key of ["reading-plan", "user-settings", "log-entries"]) void qc.invalidateQueries({ queryKey: [key] });
      toast.success(`${planTitle(cfg)} saved to your account`, {
        duration: 8000,
        action: { label: "See the plan", onClick: () => router.push("/plan") },
      });
    };
    const failed = () => {
      keepPlan(cfg, asked);
      toast.error("The plan you chose couldn't be saved yet. Reload the page to try again.", { duration: 8000 });
    };
    void (async () => {
      const { config: current } = await api<{ config: PlanConfig | null }>("/api/plan");
      if (current) {
        // Never replaced without asking: the plan page offers to switch.
        if (!asked) return;
        if (same(current, cfg)) await bringProgress(cfg);
        else if (toured) router.push(`/plan#${toHash(cfg)}`);
        else {
          // The tour is on, so after that.
          keepPlan(cfg, asked);
          tried.current = false;
        }
      } else if (asked) {
        await save(cfg);
        await bringProgress(cfg);
        saved();
      } else {
        toast(`Save the ${planTitle(cfg)} you were looking at?`, {
          duration: 20000,
          action: { label: "Save it", onClick: () => void save(cfg).then(saved).catch(failed) },
        });
      }
    })().catch(failed);
  }, [me, settings, toured, router, qc]);

  return null;
}
