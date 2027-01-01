"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { DaySheet } from "@/components/simple/day-sheet";
import { LogForm } from "@/components/simple/log-form";
import { Surface } from "@/components/simple/ui";
import { useCreateLogEntry, useDeleteLogEntry, useLogEntries } from "@/hooks/use-log-entries";
import type { useReading } from "@/hooks/use-reading";
import { WEEKDAYS, dateOf, entriesFor, shortDate, toIso } from "@/lib/plan/plan";
import type { LogEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Holds its place while the page loads. */
export const WeekSkeleton = () => <div className="mb-4 h-[5.875rem] animate-pulse rounded-xl bg-skeleton" />;

/** The last seven days, each with a check, under the name. Tapping an open one checks it off:
 *  that day's plan reading is logged on that day, or without one it asks what
 *  they read. Tapping a checked one opens what was read. */
export function Week({ r, today }: { r: ReturnType<typeof useReading>; today: number }) {
  const { data: entries } = useLogEntries();
  const create = useCreateLogEntry();
  const remove = useDeleteLogEntry();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<{ day: number; form: boolean } | null>(null);
  const days = useMemo(() => new Set(entries?.map((e) => e.date)), [entries]);
  const failed = { onError: (e: Error) => toast.error(e.message) };

  const tap = async (d: number) => {
    if (busy) return;
    if (days.has(toIso(d))) return setOpen({ day: d, form: false });
    const plan = r.early && d === today ? r.day : r.built?.days.find((x) => x.d === d);
    const left = plan ? [...plan.ch, ...plan.extra].filter((x) => !r.read.has(x)) : [];
    if (!left.length) return setOpen({ day: d, form: true });
    setBusy(true);
    const done = await Promise.allSettled(entriesFor(left, toIso(d)).map((e) => create.mutateAsync(e)));
    setBusy(false);
    const saved = done.flatMap((x): LogEntry[] => (x.status === "fulfilled" ? [x.value] : []));
    const lost = done.find((x) => x.status === "rejected");
    if (lost) toast.error(lost.reason instanceof Error ? lost.reason.message : "That didn't save");
    if (saved.length) {
      toast.success(`${d === today ? "Today" : WEEKDAYS[dateOf(d).w]} checked off`, {
        duration: 6000,
        action: { label: "Undo", onClick: () => saved.forEach((e) => remove.mutate(e.id, failed)) },
      });
    }
  };

  return (
    <>
      <Surface role="group" aria-label="Last seven days" className="mb-4 grid grid-cols-7 px-2 py-3">
        {Array.from({ length: 7 }, (_, i) => {
          const d = today - 6 + i;
          const on = days.has(toIso(d));
          const { w, d: date } = dateOf(d);
          return (
            <button
              key={d}
              type="button"
              aria-label={`${WEEKDAYS[w]}, ${shortDate(d)}, ${on ? "read" : "not read"}`}
              aria-current={d === today ? "date" : undefined}
              onClick={() => void tap(d)}
              className="flex flex-col items-center gap-2 rounded-xl py-1.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-muted"
            >
              <span className={cn("text-xs leading-none", d === today ? "font-semibold" : "text-muted-foreground")}>{WEEKDAYS[w].slice(0, 3)}</span>
              <span
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-lg text-sm tabular-nums transition-colors max-[359px]:h-7.5 max-[359px]:w-7.5",
                  on ? "bg-success text-white" : "text-muted-foreground ring-[1.5px] ring-inset ring-foreground/20",
                  d === today && !on && "font-semibold text-foreground ring-2 ring-foreground"
                )}
              >
                {on ? <Check aria-hidden className="h-5 w-5" strokeWidth={3} /> : date}
              </span>
            </button>
          );
        })}
      </Surface>
      {open && !open.form && <DaySheet at={open.day} today={today} entries={entries ?? []} onClose={() => setOpen(null)} />}
      {open?.form && (
        <LogForm
          date={toIso(open.day)}
          dayFixed
          onClose={() => setOpen(null)}
          onSave={(entry) => {
            setOpen(null);
            create.mutate(entry, failed);
          }}
        />
      )}
    </>
  );
}
