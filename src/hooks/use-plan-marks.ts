"use client";

import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useBulkCreateLogEntries, useLogEntries } from "@/hooks/use-log-entries";
import {
  chapterRange,
  countsFrom,
  entriesFor,
  isDayRead,
  readChapters,
  toIso,
  type PlanConfig,
  type PlanDay,
} from "@/lib/plan/plan";
import type { LogEntry } from "@/lib/types";

/** Plan progress for a signed-in reader. There's no separate progress record:
 *  what's read comes from the tracker's log, and marking a day writes to it. */
export function usePlanMarks(config: PlanConfig | null, today: number | null, enabled = true) {
  const { data: entries, isLoading } = useLogEntries(enabled);
  const create = useBulkCreateLogEntries();
  const qc = useQueryClient();

  const read = useMemo(
    () => (entries && config ? readChapters(config, entries) : new Set<number>()),
    [entries, config]
  );

  const toggle = useCallback(
    async (day: PlanDay) => {
      if (!config || today === null) return;
      const since = countsFrom(config);
      if (today < since) {
        toast.error("You can mark readings once the plan starts.");
        return;
      }
      try {
        if (!isDayRead(day, read)) {
          const list = [...day.ch, ...day.extra].filter((x) => !read.has(x));
          await create.mutateAsync(entriesFor(list, toIso(today)));
          return;
        }
        // Unmark: remove entries that lie wholly inside this day's reading.
        const spans = day.ch.map(chapterRange);
        const inside = (v: number) => spans.some((s) => v >= s.start && v <= s.end);
        const covers = (e: LogEntry) => {
          for (const x of day.ch) {
            const r = chapterRange(x);
            if (e.start_verse_id <= r.end && e.end_verse_id >= r.start) return true;
          }
          return false;
        };
        const from = toIso(since);
        const touching = (entries ?? []).filter((e) => e.date >= from && covers(e));
        // Reading logged before they joined counts, but isn't this day's to undo.
        const joined = toIso(config.start);
        const mine = touching.filter(
          (e) => e.date >= joined && inside(e.start_verse_id) && inside(e.end_verse_id)
        );
        const gone = new Set(mine.map((e) => e.id));
        await qc.cancelQueries({ queryKey: ["log-entries"] });
        qc.setQueryData<LogEntry[]>(["log-entries"], (old) => old?.filter((e) => !gone.has(e.id)));
        await Promise.all(
          mine.map((e) => api(`/api/log-entries/${e.id}`, { method: "DELETE" }))
        );
        await qc.invalidateQueries({ queryKey: ["log-entries"] });
        if (mine.length < touching.length) {
          toast.message("Some of this was logged earlier or in a longer entry", {
            description: "You can change it on the Calendar page.",
            duration: 5000,
          });
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "That didn't save");
        qc.invalidateQueries({ queryKey: ["log-entries"] });
      }
    },
    [config, today, read, entries, create, qc]
  );

  return { read, toggle, isLoading, busy: create.isPending };
}
