"use client";

import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useBulkCreateLogEntries, useLogEntries } from "@/hooks/use-log-entries";
import {
  chapterRange,
  chaptersRead,
  entriesFor,
  isDayRead,
  toIso,
  type PlanDay,
} from "@/lib/plan/plan";
import type { LogEntry } from "@/lib/types";

/** Plan progress for a signed-in reader. There's no separate progress record:
 *  what's read comes from the tracker's log, and marking a day writes to it. */
export function usePlanMarks(since: number | null, today: number | null, enabled = true) {
  const { data: entries, isLoading } = useLogEntries(enabled);
  const create = useBulkCreateLogEntries();
  const qc = useQueryClient();

  const read = useMemo(
    () => (entries && since !== null ? chaptersRead(entries, since) : new Set<number>()),
    [entries, since]
  );

  const toggle = useCallback(
    async (day: PlanDay) => {
      if (since === null || today === null) return;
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
        const mine = touching.filter((e) => inside(e.start_verse_id) && inside(e.end_verse_id));
        const gone = new Set(mine.map((e) => e.id));
        await qc.cancelQueries({ queryKey: ["log-entries"] });
        qc.setQueryData<LogEntry[]>(["log-entries"], (old) => old?.filter((e) => !gone.has(e.id)));
        await Promise.all(
          mine.map((e) => api(`/api/log-entries/${e.id}`, { method: "DELETE" }))
        );
        await qc.invalidateQueries({ queryKey: ["log-entries"] });
        if (mine.length < touching.length) {
          toast.message("Some of this is part of a longer entry", {
            description: "You can change that entry on the Calendar page.",
            duration: 5000,
          });
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "That didn't save");
        qc.invalidateQueries({ queryKey: ["log-entries"] });
      }
    },
    [since, today, read, entries, create, qc]
  );

  return { read, toggle, isLoading, busy: create.isPending };
}
