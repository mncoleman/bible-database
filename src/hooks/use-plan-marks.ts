"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useBulkCreateLogEntries, useCreateLogEntry, useLogEntries } from "@/hooks/use-log-entries";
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
import { unmarkChapters } from "@/lib/plan/unmark";
import type { LogEntry } from "@/lib/types";

/** Plan progress for a signed-in reader. There's no separate progress record:
 *  what's read comes from the tracker's log, and marking a day writes to it. */
export function usePlanMarks(config: PlanConfig | null, today: number | null, enabled = true) {
  const { data: entries, isLoading } = useLogEntries(enabled);
  const create = useBulkCreateLogEntries();
  const { mutateAsync: createOne } = useCreateLogEntry();
  const qc = useQueryClient();

  // Chapters being saved. Each one waits its turn, but others can go meanwhile.
  const stale = useRef(false);
  const saving = useRef(new Set<number>());
  // Tapped again while saving: the tap waits, then goes through.
  const again = useRef(new Set<number>());
  const latest = useRef<(x: number) => boolean>(() => false);

  const read = useMemo(
    () => (entries && config ? readChapters(config, entries) : new Set<number>()),
    [entries, config]
  );

  const toggle = useCallback(
    async (day: PlanDay) => {
      // A chapter still being saved has no id to delete by yet.
      if (!config || today === null || saving.current.size) return;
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
        // Unmark: remove entries that lie wholly inside this day's reading. Within
        // one unbroken stretch: a chronological day can hold Psalms 3 and 5
        // without 4, and an entry for 3-5 isn't this day's to delete.
        const spans = entriesFor(day.ch, "");
        const inside = (e: LogEntry) =>
          spans.some((s) => e.start_verse_id >= s.start_verse_id && e.end_verse_id <= s.end_verse_id);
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
          (e) => e.date >= joined && inside(e)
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

  /** Marks one chapter, or unmarks it if it was read. False when it can't. */
  const toggleChapter = useCallback(
    (x: number): boolean => {
      if (!config || !entries || today === null || create.isPending) return false;
      if (saving.current.has(x)) {
        if (!again.current.delete(x)) again.current.add(x);
        return true;
      }
      const since = countsFrom(config);
      if (today < since) {
        toast.error("You can mark readings once the plan starts.");
        return false;
      }
      const { start, end } = chapterRange(x);
      let work: () => Promise<unknown>;
      if (!read.has(x)) {
        work = () => createOne({ date: toIso(today), start_verse_id: start, end_verse_id: end });
      } else {
        const touching = entries.filter((e) => e.date >= toIso(since) && e.start_verse_id <= end && e.end_verse_id >= start);
        // Reading logged before they joined counts, but isn't the plan's to undo.
        const mine = touching.filter((e) => e.date >= toIso(config.start));
        if (!mine.length || mine.length < touching.length) {
          toast.message("This was logged before you joined the plan", {
            description: "You can change it on the Calendar page.",
            duration: 5000,
          });
          return false;
        }
        // Just saved elsewhere, so there's nothing to delete by yet.
        if (mine.some((e) => e.id.startsWith("temp-"))) return false;
        // A longer entry keeps the rest of what it covered. An entry never
        // leaves its book, so the chapters next to this one are in it too.
        const rest = mine.flatMap((e) => [
          ...(e.start_verse_id < start ? [{ date: e.date, start_verse_id: e.start_verse_id, end_verse_id: chapterRange(x - 1).end }] : []),
          ...(e.end_verse_id > end ? [{ date: e.date, start_verse_id: chapterRange(x + 1).start, end_verse_id: e.end_verse_id }] : []),
        ]);
        const gone = new Set(mine.map((e) => e.id));
        work = async () => {
          await qc.cancelQueries({ queryKey: ["log-entries"] });
          const now = new Date().toISOString();
          const kept = rest.map((e, i): LogEntry => ({ ...e, id: `temp-${now}-${x}-${i}`, user_id: "", created_at: now, updated_at: now }));
          qc.setQueryData<LogEntry[]>(["log-entries"], (old) => old && [...kept, ...old.filter((e) => !gone.has(e.id))]);
          // Saved first, so a lost connection can't lose reading.
          if (rest.length) await api("/api/log-entries/bulk", { method: "POST", body: JSON.stringify({ entries: rest }) });
          await Promise.all(mine.map((e) => api(`/api/log-entries/${e.id}`, { method: "DELETE" })));
          if (rest.length) stale.current = true;
        };
      }
      saving.current.add(x);
      void work()
        .catch((e) => {
          toast.error(e instanceof Error ? e.message : "That didn't save");
          stale.current = true;
        })
        .finally(() => {
          saving.current.delete(x);
          // After the page has drawn what was just saved.
          if (again.current.delete(x)) setTimeout(() => latest.current(x), 50);
          // Not while another chapter is on its way, or it would blink off.
          if (!stale.current || saving.current.size) return;
          stale.current = false;
          void qc.invalidateQueries({ queryKey: ["log-entries"] });
        });
      return true;
    },
    [config, today, read, entries, create.isPending, createOne, qc]
  );

  /** Marks and unmarks many chapters in one go. False when nothing was saved. */
  const setChapters = useCallback(
    async (on: number[], off: number[]): Promise<boolean> => {
      if (!config || today === null) return false;
      const wait = () => toast.message("Still saving. Try again in a moment.");
      // Chapters tapped just before this get to finish.
      for (let i = 0; saving.current.size && i < 40; i++) await new Promise((r) => setTimeout(r, 100));
      if (saving.current.size || create.isPending) {
        wait();
        return false;
      }
      const since = countsFrom(config);
      if (today < since) {
        toast.error("You can mark readings once the plan starts.");
        return false;
      }
      try {
        if (on.length) await create.mutateAsync(entriesFor(on, toIso(today)));
        if (!off.length) return true;
        const { gone, rest, early, waiting } = unmarkChapters(
          qc.getQueryData<LogEntry[]>(["log-entries"]) ?? [],
          off,
          toIso(since),
          toIso(config.start)
        );
        if (waiting) {
          wait();
          return false;
        }
        if (gone.length) {
          // Saved first, so a lost connection can't lose reading.
          if (rest.length) await api("/api/log-entries/bulk", { method: "POST", body: JSON.stringify({ entries: rest }) });
          const deleted = await Promise.allSettled(gone.map((id) => api(`/api/log-entries/${id}`, { method: "DELETE" })));
          // Fetched again first, so another try sees what's already saved.
          await qc.invalidateQueries({ queryKey: ["log-entries"] });
          if (deleted.some((d) => d.status === "rejected")) throw new Error("Some of that didn't save. Try again.");
        }
        if (early) {
          toast.message("Some of this was logged before you joined the plan", {
            description: "You can change it on the Calendar page.",
            duration: 5000,
          });
        }
        return true;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "That didn't save");
        void qc.invalidateQueries({ queryKey: ["log-entries"] });
        return false;
      }
    },
    [config, today, create, qc]
  );

  useEffect(() => {
    latest.current = toggleChapter;
  }, [toggleChapter]);

  return { read, toggle, toggleChapter, setChapters, isLoading, busy: create.isPending };
}
