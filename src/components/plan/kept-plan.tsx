"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useMe } from "@/hooks/use-me";
import { api } from "@/lib/api";
import { forgetKeptPlan, keepPlan, keptPlan, loadLocal, saveLocal } from "@/lib/plan/device";
import { chaptersRead, countsFrom, entriesFor, localToday, planTitle, toHash, toIso, type PlanConfig } from "@/lib/plan/plan";

const noop = () => () => {};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** On the pages for getting an account: says the plan they chose is coming
 *  along. In a form it also goes with the request, because the email that
 *  answers it may be opened on another device. */
export function KeptPlanNote({ field = false }: { field?: boolean }) {
  // A string, so it's the same value on every render.
  const hash = useSyncExternalStore(noop, () => { const k = keptPlan(); return k ? toHash(k.cfg) : ""; }, () => "");
  const title = useSyncExternalStore(noop, () => { const k = keptPlan(); return k ? planTitle(k.cfg) : ""; }, () => "");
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

/** Saves the plan someone chose while signed out, once they're in. */
export function KeptPlanSync() {
  const { data: me } = useMe();
  const router = useRouter();
  const qc = useQueryClient();
  const tried = useRef(false);

  useEffect(() => {
    if (!me || tried.current) return;
    tried.current = true;
    const kept = keptPlan();
    if (!kept) return;
    // Taken first, so two open tabs can't both save it.
    forgetKeptPlan();
    void (async () => {
      const { config: current } = await api<{ config: PlanConfig | null }>("/api/plan");
      if (current && !same(current, kept.cfg)) {
        // Never replaced without asking: the plan page offers to switch.
        if (kept.asked) router.push(`/plan#${toHash(kept.cfg)}`);
        return;
      }
      if (!current) await api("/api/plan", { method: "PUT", body: JSON.stringify({ config: kept.cfg, setGoal: true }) });

      // Bring along what was ticked off on this device.
      const local = loadLocal();
      const done = local.plans[kept.cfg.k]?.done ?? [];
      if (done.length && localToday() >= kept.cfg.start) {
        const log = await api<Parameters<typeof chaptersRead>[0]>("/api/log-entries");
        const read = chaptersRead(log, countsFrom(kept.cfg));
        const entries = entriesFor(done.filter((x) => !read.has(x)), toIso(localToday()));
        if (entries.length) await api("/api/log-entries/bulk", { method: "POST", body: JSON.stringify({ entries }) });
      }
      delete local.plans[kept.cfg.k];
      saveLocal({ cur: null, plans: local.plans });

      for (const key of ["reading-plan", "user-settings", "log-entries"]) void qc.invalidateQueries({ queryKey: [key] });
      toast.success(`${planTitle(kept.cfg)} saved to your account`, {
        duration: 8000,
        action: { label: "See the plan", onClick: () => router.push("/plan") },
      });
    })().catch(() => {
      keepPlan(kept.cfg, kept.asked);
      toast.error("The plan you chose couldn't be saved yet. Reload the page to try again.", { duration: 8000 });
    });
  }, [me, router, qc]);

  return null;
}
