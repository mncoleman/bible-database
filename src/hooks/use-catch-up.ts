"use client";

import { toast } from "sonner";
import type { useReading } from "@/hooks/use-reading";
import { useSaveReadingPlan } from "@/hooks/use-reading-plan";
import { rebalance } from "@/lib/plan/plan";

/** Spreads what was missed over the days that are left, with Undo. */
export function useCatchUp(r: ReturnType<typeof useReading>) {
  const save = useSaveReadingPlan();
  const catchUp = () => {
    const next = r.plan && rebalance(r.plan, r.read, r.today!);
    if (!next) return void toast.error("There are no reading days left. Choose a later finish date.");
    const before = r.plan!;
    save.mutate(
      { config: next },
      {
        onSuccess: () =>
          toast.success("Your plan is caught up", {
            duration: 6000,
            action: { label: "Undo", onClick: () => save.mutate({ config: before }) },
          }),
        onError: (e) => toast.error(e.message),
      }
    );
  };
  return { catchUp, busy: save.isPending };
}
