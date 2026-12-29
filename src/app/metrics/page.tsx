"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { Icon } from "@/components/simple/icons";
import { toast } from "sonner";
import { LogEntryForm } from "@/components/forms/log-entry-form";
import { BigButton, List, Loading, Page, Row, Sheet, Surface } from "@/components/simple/ui";
import { Night } from "@/components/simple/night";
import { useCreateLogEntry, useDeleteLogEntry, useLogEntries, useUpdateLogEntry } from "@/hooks/use-log-entries";
import { useReading } from "@/hooks/use-reading";
import { useNotices } from "@/hooks/use-social";
import Bible from "@/lib/bible/bible";
import { CHAPTERS, MONTHS, WEEKDAYS, count, dateOf, dayNumber, planTitle, shortDate, toIso } from "@/lib/plan/plan";
import type { LogEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Days in a row up to today. Today only counts once something is logged. */
function streakOf(days: ReadonlySet<string>, today: number) {
  let n = 0;
  for (let d = days.has(toIso(today)) ? today : today - 1; days.has(toIso(d)); d--) n++;
  return n;
}

export default function YouPage() {
  const r = useReading();
  const { data: entries } = useLogEntries();
  const { data: notices = [] } = useNotices();
  const reply = notices.find((n) => n.kind === "reply" && n.isNew);
  const days = useMemo(() => new Set(entries?.map((e) => e.date)), [entries]);
  const [open, setOpen] = useState<number | null>(null);

  if (r.loading || r.today === null) return <Page title="You"><Loading /></Page>;
  const percent = (r.read.size / CHAPTERS.length) * 100;
  const streak = streakOf(days, r.today);

  return (
    <Page title="You">
      <Night className="flex items-center gap-6 p-6">
        <BigRing percent={percent} />
        <dl className="min-w-0 space-y-4">
          <div className="flex flex-col-reverse">
            <dt className="text-sm text-white/75">Streak</dt>
            <dd className="whitespace-nowrap text-2xl font-bold tabular-nums">{count(streak, "day")}</dd>
          </div>
          <div className="flex flex-col-reverse">
            <dt className="text-sm text-white/75">{r.plan ? "Plan ends" : "Chapters read"}</dt>
            <dd className="whitespace-nowrap text-2xl font-bold tabular-nums">{r.plan ? shortDate(r.plan.end) : r.read.size.toLocaleString()}</dd>
          </div>
        </dl>
      </Night>

      <Month today={r.today} days={days} onOpen={setOpen} />

      <List>
        <Row lead={<Icon name="plan" />} label="Reading plan" value={r.plan ? planTitle(r.plan).replace(/ \(.*/, "") : "None"} href="/plan" />
        <Row lead={<Icon name="today" />} label="Calendar" href="/calendar" />
        <Row lead={<Icon name="library" />} label="Charts and pace" href="/metrics/charts" />
        <Row lead={<Icon name="settings" />} label="Settings" href="/settings" />
        {reply && <Row lead={<Icon name="reply" />} label="Your feedback has a reply" href={`/settings/feedback#${reply.name}`} />}
      </List>

      {open !== null && <Day at={open} today={r.today} entries={entries ?? []} onClose={() => setOpen(null)} />}
    </Page>
  );
}

/** How much of the whole Bible they've read. */
function BigRing({ percent }: { percent: number }) {
  const around = 2 * Math.PI * 52;
  return (
    <div className="relative h-36 w-36 shrink-0" role="img" aria-label={`${Math.floor(percent)}% of the Bible read`}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="10" stroke="white" strokeOpacity=".16" />
        {percent > 0 && (
          <circle cx="60" cy="60" r="52" fill="none" strokeWidth="10" strokeLinecap="round" stroke="#fdfbf6" strokeDasharray={`${(Math.max(percent, 1) / 100) * around} ${around}`} />
        )}
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl leading-none font-bold tabular-nums">{percent > 0 && percent < 1 ? "<1" : Math.floor(percent)}%</span>
        <span className="mt-1.5 text-xs text-white/75">of the Bible</span>
      </span>
    </div>
  );
}

function Month({ today, days, onOpen }: { today: number; days: ReadonlySet<string>; onOpen: (d: number) => void }) {
  const [back, setBack] = useState(0);
  const now = dateOf(today);
  const first = dayNumber(now.y, now.m - back, 1);
  const { y, m, w } = dateOf(first);
  const length = dayNumber(y, m + 1, 1) - first;
  const arrow = "flex h-11 w-11 items-center justify-center rounded-full text-primary outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-25";
  return (
    <Surface className="px-4 pt-4 pb-5">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="pl-2 font-semibold">{MONTHS[m]} {y}</h2>
        <div className="flex">
          <button type="button" aria-label="Previous month" className={arrow} onClick={() => setBack(back + 1)}><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" aria-label="Next month" className={arrow} disabled={!back} onClick={() => setBack(back - 1)}><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 justify-items-center gap-y-1.5">
        {WEEKDAYS.map((d) => <span key={d} aria-hidden className="pb-1 text-xs text-muted-foreground">{d[0]}</span>)}
        {Array.from({ length }, (_, i) => {
          const d = first + i;
          const on = days.has(toIso(d));
          return (
            <button
              key={d}
              type="button"
              style={i ? undefined : { gridColumnStart: w + 1 }}
              disabled={d > today}
              onClick={() => onOpen(d)}
              aria-label={`${shortDate(d)}${on ? ", read" : ""}`}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full text-sm tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:text-muted-foreground/50",
                on ? "bg-primary font-semibold text-primary-foreground" : "enabled:hover:bg-muted",
                d === today && !on && "ring-2 ring-inset ring-primary font-semibold"
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </Surface>
  );
}

/** What was read on one day, and a way to add or fix it. */
function Day({ at, today, entries, onClose }: { at: number; today: number; entries: LogEntry[]; onClose: () => void }) {
  const create = useCreateLogEntry();
  const update = useUpdateLogEntry();
  const remove = useDeleteLogEntry();
  const [form, setForm] = useState<LogEntry | "new" | null>(null);
  const date = toIso(at);
  const list = entries.filter((e) => e.date === date).sort((a, b) => a.start_verse_id - b.start_verse_id);
  const failed = { onError: (e: Error) => toast.error(e.message) };
  const icon = "flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40";
  return (
    <>
      <Sheet open={!form} onClose={onClose} title={at === today ? "Today" : shortDate(at, true)}>
        {list.length ? (
          <List>
            {list.map((e) => {
              const name = Bible.displayVerseRange(e.start_verse_id, e.end_verse_id);
              const saving = e.id.startsWith("temp-");
              return (
                <Row
                  key={e.id}
                  label={name}
                  trail={
                    <span className="flex shrink-0">
                      <button type="button" className={icon} disabled={saving} aria-label={`Change ${name}`} onClick={() => setForm(e)}><Pencil className="h-4 w-4" /></button>
                      <button type="button" className={icon} disabled={saving} aria-label={`Delete ${name}`} onClick={() => {
                        remove.mutate(e.id, {
                          ...failed,
                          onSuccess: () => toast.success(`${name} removed`, {
                            duration: 6000,
                            action: { label: "Undo", onClick: () => create.mutate({ date: e.date, start_verse_id: e.start_verse_id, end_verse_id: e.end_verse_id }, failed) },
                          }),
                        });
                      }}><Trash2 className="h-4 w-4" /></button>
                    </span>
                  }
                />
              );
            })}
          </List>
        ) : (
          <p className="px-1 text-muted-foreground">Nothing logged.</p>
        )}
        <BigButton onClick={() => setForm("new")}>Add reading</BigButton>
      </Sheet>
      <LogEntryForm
        key={form === "new" ? "new" : form?.id}
        open={!!form}
        onOpenChange={(o) => !o && setForm(null)}
        editing={form !== "new" && !!form}
        hideDate
        initialValues={form === "new" || !form ? { date, start_verse_id: 0, end_verse_id: 0 } : form}
        onSubmit={(entry) => {
          if (form && form !== "new") update.mutate({ id: form.id, ...entry }, failed);
          else create.mutate(entry, failed);
          setForm(null);
        }}
      />
    </>
  );
}
