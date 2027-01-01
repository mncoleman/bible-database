"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Link2,
  Sheet as SheetIcon,
  SlidersHorizontal,
  UserPlus,
} from "lucide-react";
import { Box, CheckRow } from "@/components/check-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarDialog } from "@/components/plan/calendar-dialog";
import { DateButton } from "@/components/plan/date-button";
import { DayCardBody } from "@/components/plan/day-card";
import { useBulkCreateLogEntries } from "@/hooks/use-log-entries";
import { useChapterUrl } from "@/hooks/use-chapter-url";
import { useMe, type Me } from "@/hooks/use-me";
import { usePlanMarks } from "@/hooks/use-plan-marks";
import {
  useAutoSavePlan,
  useReadingPlan,
  useRemoveReadingPlan,
  useSaveReadingPlan,
} from "@/hooks/use-reading-plan";
import { useToday } from "@/hooks/use-today";
import { download, toCsv, toIcs, toPdf } from "@/lib/plan/export";
import {
  ALL_BOOKS,
  CHALLENGE_PLANS,
  CHAPTERS,
  GOSPELS,
  MAX_PLAN_DAYS,
  MONTHS,
  NEW_TESTAMENT,
  OLD_TESTAMENT,
  ORDERS,
  WEEKDAYS,
  bookName,
  buildPlan,
  count,
  currentCycle,
  cycleByKey,
  dateOf,
  dayNumber,
  dayRuns,
  dayText,
  defaultConfig,
  entriesFor,
  freshConfig,
  fromHash,
  inGroupPlan,
  isCustomized,
  officialStart,
  samePlan,
  isDayRead,
  minutesText,
  nextCycle,
  planTitle,
  readingStyle,
  rebalance,
  runText,
  shortDate,
  toHash,
  toIso,
  type Order,
  type PlanConfig,
  type PlanDay,
} from "@/lib/plan/plan";
import { MonthRail, monthKey } from "@/components/plan/month-rail";
import { readingLink } from "@/lib/bible/bible-apps";
import { Pill } from "@/components/pill";
import { keepPlan, loadLocal, saveLocal, type Local } from "@/lib/plan/device";
import { standingOf } from "@/lib/plan/status";
import { scrollToTop } from "@/components/simple/scroller";
import { cn } from "@/lib/utils";

/* ---------- small controls ---------- */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      {children}
    </div>
  );
}

/** A list where one row is chosen, for choices too long to sit side by side. */
function Choices({ label, rows }: { label: string; rows: { key: string; name: string; note?: string; on: boolean; pick: () => void }[] }) {
  return (
    <div role="group" aria-label={label} className="relative z-10 divide-y divide-foreground/10 overflow-hidden rounded-lg border border-foreground/15">
      {rows.map((x) => (
        <button
          key={x.key}
          type="button"
          aria-pressed={x.on}
          onClick={x.pick}
          className={cn(
            "flex w-full items-center gap-3 px-3 py-2 text-left text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50",
            x.on ? "bg-foreground/10 font-medium" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
          )}
        >
          <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full border", x.on ? "border-primary" : "border-foreground/30")}>
            {x.on && <span className="h-2 w-2 rounded-full bg-primary" />}
          </span>
          <span className="min-w-0 flex-1">{x.name}</span>
          {x.note && <span className="shrink-0 text-xs font-normal text-muted-foreground">{x.note}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------- builder ---------- */

export function PlanBuilder() {
  // A shared link carries its plan after the #. Read it once the page is in
  // place: during an in-app navigation the address updates after first render.
  const [link, setLink] = useState<{ n: number; cfg: PlanConfig | null }>({ n: 0, cfg: null });
  useEffect(() => {
    const take = () => {
      const cfg = fromHash(window.location.hash);
      if (!cfg) return;
      window.history.replaceState(null, "", window.location.pathname);
      setLink((l) => ({ n: l.n + 1, cfg }));
    };
    take();
    window.addEventListener("hashchange", take);
    return () => window.removeEventListener("hashchange", take);
  }, []);

  const today = useToday();
  const { data: me, isError } = useMe();
  const { data: saved, isLoading, error } = useReadingPlan();
  if (today === null || (me === undefined && !isError) || (me && isLoading)) {
    return (
      <div>
        <h1 className="mb-6 text-2xl font-bold">Reading plan</h1>
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    );
  }
  if (me && error) {
    return (
      <div>
        <h1 className="mb-6 text-2xl font-bold">Reading plan</h1>
        <p className="text-sm">Your plan could not be loaded. Check your connection and reload the page.</p>
      </div>
    );
  }
  return (
    <Builder
      key={`${me?.id ?? "guest"}-${link.n}`}
      today={today}
      me={me ?? null}
      saved={saved ?? null}
      // A plain link to the plan they're already in opens their own version.
      shared={link.cfg && saved && link.cfg.k === saved.k && inGroupPlan(saved) && !isCustomized(link.cfg) ? null : link.cfg}
    />
  );
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function Builder({
  today,
  me,
  saved,
  shared,
}: {
  today: number;
  me: Me | null;
  saved: PlanConfig | null;
  shared: PlanConfig | null;
}) {
  const [local, setLocal] = useState<Local>(() => {
    const l = loadLocal();
    if (!shared) return l;
    // A shared link replaces the settings but keeps any progress on that plan.
    return {
      cur: shared.k,
      plans: { ...l.plans, [shared.k]: { cfg: shared, done: l.plans[shared.k]?.done ?? [] } },
    };
  });
  const [draft, setDraft] = useState<PlanConfig | null>(() => {
    if (!me) return null;
    if (shared) return samePlan(shared, saved) ? null : shared;
    return saved ? null : local.cur ? local.plans[local.cur].cfg : null;
  });
  /** The plan as it was when the page opened, to go back to. */
  const [original] = useState(saved);
  // A plan from a link isn't theirs until they switch to it.
  const [linked, setLinked] = useState(!!shared && !samePlan(shared, saved));
  const [focus, setFocus] = useState<number | null>(null);
  const [view, setView] = useState<"list" | "calendar">("list");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const options = useRef<HTMLDivElement>(null);
  const [booksOpen, setBooksOpen] = useState(false);
  const [setGoal, setSetGoal] = useState(true);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    if (!me) saveLocal(local);
  }, [me, local]);

  const fallback = useMemo(() => defaultConfig(today), [today]);
  const cfg = me ? (draft ?? saved ?? fallback) : local.cur ? local.plans[local.cur].cfg : fallback;
  const plan = useMemo(() => buildPlan(cfg), [cfg]);

  const chapterUrl = useChapterUrl();
  const save = useSaveReadingPlan();
  const autoSave = useAutoSavePlan();
  const remove = useRemoveReadingPlan();
  const createEntries = useBulkCreateLogEntries();
  const qc = useQueryClient();

  /* progress: the tracker's log when signed in, this device otherwise */
  const marks = usePlanMarks(cfg, today, !!me);
  const localDone = local.plans[cfg.k]?.done;
  const localRead = useMemo(() => new Set(localDone ?? []), [localDone]);
  const read = me ? marks.read : localRead;
  const tracking = !me || (!!saved && !draft);

  // A plan chosen here is saved to their account when they get one.
  useEffect(() => {
    if (!me && shared) keepPlan(shared, false);
  }, [me, shared]);

  const change = (next: PlanConfig) => {
    setFocus(null);
    if (me) {
      // Until the log is here, a catch-up can't be worked out again.
      const saves = !!saved && !linked && !marks.isLoading && buildPlan(next).days.length > 0;
      setDraft(saves || samePlan(next, saved) ? null : next);
      if (saves && !samePlan(next, saved)) autoSave(saved, next);
      return;
    }
    keepPlan(next, false);
    setLocal((l) => ({
      cur: next.k,
      plans: { ...l.plans, [next.k]: { cfg: next, done: l.plans[next.k]?.done ?? [] } },
    }));
  };
  const edit = (patch: Partial<PlanConfig>) => {
    const next = { ...cfg, rb: null, ...patch };
    // Part way through, only what's still unread is laid out again.
    const started = today > officialStart(next) && read.size > 0 && !("rb" in patch);
    change((started && rebalance(next, read, today)) || next);
  };
  const choose = (key: string) => {
    // A different plan keeps the way they like to read.
    const { order, days, psalm, proverb } = cfg;
    const fresh = { ...freshConfig(cycleByKey(key)!), order, days, psalm, proverb };
    change((me ? [saved, original].find((c) => c?.k === key) : local.plans[key]?.cfg) ?? fresh);
  };

  const toggle = (day: PlanDay) => {
    if (me) return void marks.toggle(day);
    const next = new Set(read);
    const done = isDayRead(day, read);
    day.ch.forEach((x) => (done ? next.delete(x) : next.add(x)));
    setLocal((l) => ({ cur: cfg.k, plans: { ...l.plans, [cfg.k]: { cfg, done: [...next] } } }));
  };

  const toggleChapter = (x: number) => {
    if (me) return marks.toggleChapter(x);
    setLocal((l) => {
      const done = new Set(l.plans[cfg.k]?.done ?? []);
      if (!done.delete(x)) done.add(x);
      return { cur: cfg.k, plans: { ...l.plans, [cfg.k]: { cfg, done: [...done] } } };
    });
    return true;
  };

  const savePlan = async (config: PlanConfig, goal: boolean) => {
    try {
      await save.mutateAsync({ config, setGoal: goal });
      // Bring along anything ticked off on this device before signing in.
      const done = local.plans[config.k]?.done.filter((x) => !read.has(x)) ?? [];
      if (done.length) {
        await createEntries.mutateAsync(entriesFor(done, toIso(today)));
      }
      if (local.plans[config.k]) {
        const plans = { ...local.plans };
        delete plans[config.k];
        const next = { cur: null, plans };
        setLocal(next);
        saveLocal(next);
      }
      setDraft(null);
      setLinked(false);
      toast.success("Plan saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Your plan could not be saved.");
      qc.invalidateQueries({ queryKey: ["log-entries"] });
    }
  };

  const catchUp = () => {
    const next = rebalance(cfg, read, today);
    if (!next) return void toast.error("There are no reading days left. Move the finish date later.");
    if (me) void savePlan(next, false);
    else change(next);
  };
  const undoCatchUp = () => (me && !draft ? void savePlan({ ...cfg, rb: null }, false) : change({ ...cfg, rb: null }));

  const { days } = plan;
  const staying = !!saved && saved.k === cfg.k && inGroupPlan(saved) && inGroupPlan(cfg);
  // Same plan and same dates: only the way of reading it differs.
  const sameDates = staying && cfg.start === saved.start && cfg.end === saved.end;
  const words = (list: number[]) => list.reduce((s, x) => s + CHAPTERS[x].w, 0);
  const total = words(plan.all);
  const got = words(plan.all.filter((x) => read.has(x)));
  const pct = total ? Math.round((got / total) * 100) : 0;
  const missed = days
    .filter((d) => d.d < today)
    .flatMap((d) => d.ch)
    .filter((x) => !read.has(x)).length;
  const behind = missed > 0 && standingOf(cfg, read, today).behind > 0;
  const fi = Math.max(
    0,
    focus !== null
      ? days.findIndex((d) => d.d === focus)
      : (days.findIndex((d) => d.d >= today) + days.length) % Math.max(1, days.length)
  );
  const focusDay = days[fi];

  /** Opens the options on a phone. On a computer they're already beside the
   *  plan, so this points them out. */
  const showOptions = () => {
    flushSync(() => setSettingsOpen(true));
    options.current?.focus({ preventScroll: true });
    options.current?.scrollIntoView({ block: "start" });
  };

  const copyLink = async () => {
    const url = `${window.location.origin}/plan#${toHash(cfg)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied", { description: "It shares the plan, not your progress." });
    } catch {
      toast.message("Copy this link", { description: url, duration: 15000 });
    }
  };
  const icsFile = () => download("bible-reading-plan.ics", "text/calendar", toIcs(cfg.k, plan));
  const pdf = async () => {
    try {
      download("bible-reading-plan.pdf", "application/pdf", (await toPdf(cfg, plan, read)) as BlobPart);
    } catch {
      toast.error("The PDF could not be made. Check your connection and try again.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Reading plan</h1>
        <Button
          variant="outline"
          className="lg:hidden"
          data-guide="plan"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen(!settingsOpen)}
        >
          <SlidersHorizontal className="h-4 w-4" />
          {settingsOpen ? "Hide options" : "Adjust Plan"}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
        {/* The wrapper sticks, not the card: globals.css sets cards to relative. */}
        <div
          ref={options}
          tabIndex={-1}
          className={cn("scroll-mt-20 rounded-xl outline-none focus:ring-2 focus:ring-blue-600 dark:focus:ring-blue-500 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto", !settingsOpen && "hidden lg:block")}
        >
          <Card>
            <CardContent>
              <Settings
                cfg={cfg}
                today={today}
                booksOpen={booksOpen}
                setBooksOpen={setBooksOpen}
                choose={choose}
                edit={edit}
                note={saved && !linked ? "Changes are saved as you make them." : null}
              />
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold">{planTitle(cfg)}</h2>
              {me && (tracking || staying) && cfg.end >= today && (
                <Badge>{inGroupPlan(cfg) ? "You're in this plan" : "You're following this plan"}</Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {shortDate(cfg.start, true)} to {shortDate(cfg.end, true)}, {count(days.length, "reading day")}
              {cfg.rb && " left"}
            </p>
            <p className="text-sm text-muted-foreground">{readingStyle(cfg)}</p>
          </div>

          {!me && (
            <Card>
              <CardContent className="space-y-3">
                <h3 className="text-lg font-semibold">Save this plan</h3>
                <p className="text-sm">
                  With an account, you can follow this plan on any device and see each day&apos;s reading. Your choices
                  here are saved to it when you sign in. Until then, they&apos;re only kept on this device.
                </p>
                <div className="relative z-10 flex flex-wrap gap-2">
                  <Button asChild size="lg" onClick={() => keepPlan(cfg, true)}>
                    <Link href="/request-account">
                      <UserPlus /> Create an account to save it
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" onClick={() => keepPlan(cfg, true)}>
                    <Link href="/login">Sign in</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {me && !tracking && (
            <Card>
              <CardContent className="space-y-3">
                <p className="text-sm">
                  {saved
                    ? staying
                      ? `You're already in the group's ${planTitle(cfg)}. ${
                          sameDates
                            ? `This link only changes how you read it: ${readingStyle(cfg)}. You read it now as: ${readingStyle(saved)}.`
                            : `This link has other dates: ${shortDate(cfg.start)} to ${shortDate(cfg.end, true)}. Yours are ${shortDate(saved.start)} to ${shortDate(saved.end, true)}.`
                        }`
                      : `You're following ${inGroupPlan(saved) ? `the group's ${planTitle(saved)}` : "your own plan"}. Save to switch to this one. What you've already read stays in your log.`
                    : inGroupPlan(cfg) && isCustomized(cfg)
                      ? `You'll be in the group's ${planTitle(cfg)}, reading it your way: ${readingStyle(cfg)}.`
                      : "Save this plan to follow it day by day. Marking a day as read adds it to your reading log."}
                </p>
                <CheckRow on={setGoal} onChange={setSetGoal} label="Use this plan for the dates and daily goal in Settings" />
                <div className="flex flex-wrap gap-2">
                  <Button className="relative z-10" onClick={() => savePlan(cfg, setGoal)} disabled={save.isPending || !days.length}>
                    {save.isPending
                      ? "Saving…"
                      : staying
                        ? sameDates ? "Read it this way" : "Use these dates"
                        : saved
                          ? "Switch to this plan"
                          : inGroupPlan(cfg)
                            ? `Join the ${planTitle(cfg)}`
                            : "Follow this plan"}
                  </Button>
                  <Button className="relative z-10" variant="outline" onClick={showOptions}>
                    Edit plan
                  </Button>
                  {saved && (
                    <Button className="relative z-10" variant="outline" onClick={() => { setDraft(null); setLinked(false); }}>
                      {staying ? "Keep it as it is" : `Stay on ${inGroupPlan(saved) ? `the ${planTitle(saved)}` : "your own plan"}`}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {!days.length || !focusDay ? (
            <Card>
              <CardContent className="text-sm">
                There are no reading days between those dates. Choose a later finish or more days of the week.
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardContent>
                  <DayCardBody
                    day={focusDay}
                    today={today}
                    detail={`Reading day ${fi + 1} of ${days.length}${cfg.rb ? " left" : ""}`}
                    read={read}
                    busy={marks.busy}
                    chapterUrl={chapterUrl}
                    onToggle={() =>
                      tracking ? toggle(focusDay) : toast.message("Save this plan first, then mark days as read.")
                    }
                    onToggleChapter={(x) => {
                      if (tracking) return toggleChapter(x);
                      toast.message("Save this plan first, then mark chapters as read.");
                      return false;
                    }}
                  >
                    <div className="relative z-10 flex gap-1">
                      <Button variant="outline" size="icon" aria-label="Previous reading day" disabled={fi === 0} onClick={() => setFocus(days[fi - 1].d)}>
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="icon" aria-label="Next reading day" disabled={fi === days.length - 1} onClick={() => setFocus(days[fi + 1].d)}>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </DayCardBody>
                </CardContent>
              </Card>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{pct}% read</span>
                  <span className="text-muted-foreground">
                    About {minutesText(days.reduce((s, d) => s + d.words, 0) / days.length)} a day
                  </span>
                </div>
                <div
                  className="h-2.5 overflow-hidden rounded-full bg-foreground/10"
                  role="progressbar"
                  aria-label="Plan progress"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pct}%` }} />
                </div>
              </div>

              {tracking && missed > 0 && today <= cfg.end && (got > 0 || cfg.rb) && (
                <Notice action={behind ? "Spread them over the days left" : "Rearrange what's left"} onAction={catchUp} busy={save.isPending}>
                  {behind
                    ? `You have ${count(missed, "chapter")} to catch up on.`
                    : "You've read enough to be on track, in your own order."}
                </Notice>
              )}
              {cfg.rb && (
                <Notice action="Undo" onAction={undoCatchUp} busy={save.isPending}>
                  Rescheduled from {shortDate(cfg.rb.from)}. What you had already read is left out below.
                </Notice>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div role="group" aria-label="View" className="flex gap-1.5">
                  <Pill on={view === "list"} onClick={() => setView("list")}>List</Pill>
                  <Pill on={view === "calendar"} onClick={() => setView("calendar")}>Calendar</Pill>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={pdf}>
                    <FileDown className="h-4 w-4" /> PDF
                  </Button>
                  {me && tracking ? (
                    <CalendarDialog onDownload={icsFile} />
                  ) : (
                    <Button variant="outline" size="sm" onClick={icsFile}>
                      <CalendarPlus className="h-4 w-4" /> Calendar file
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={() => download("bible-reading-plan.csv", "text/csv", toCsv(plan, read))}>
                    <SheetIcon className="h-4 w-4" /> Spreadsheet
                  </Button>
                  <Button variant="outline" size="sm" onClick={copyLink}>
                    <Link2 className="h-4 w-4" /> Share link
                  </Button>
                </div>
              </div>

              <MonthRail key={view} days={days} today={today} read={read} />
              {view === "list" ? (
                <DayList
                  days={days}
                  today={today}
                  read={read}
                  chapterUrl={chapterUrl}
                  onToggle={tracking ? toggle : null}
                  busy={marks.busy}
                />
              ) : (
                <MonthGrid
                  days={days}
                  today={today}
                  read={read}
                  onPick={(d) => {
                    setFocus(d);
                    scrollToTop("smooth");
                  }}
                />
              )}

              {me && saved && !draft && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={remove.isPending}
                  onBlur={() => setConfirmRemove(false)}
                  onClick={() => {
                    if (!confirmRemove) return setConfirmRemove(true);
                    setConfirmRemove(false);
                    remove.mutate(undefined, {
                      onSuccess: () => toast.success("Plan removed. Your reading log is unchanged."),
                      onError: (e) => toast.error(e.message),
                    });
                  }}
                >
                  {confirmRemove ? "Tap again to stop following" : "Stop following this plan"}
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Notice({
  children,
  action,
  onAction,
  busy,
}: {
  children: React.ReactNode;
  action: string;
  onAction: () => void;
  busy: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-foreground/15 px-4 py-3 text-sm">
      <span>{children}</span>
      <Button variant="outline" size="sm" onClick={onAction} disabled={busy}>
        {action}
      </Button>
    </div>
  );
}

/* ---------- settings ---------- */

const BOOK_SETS: [string, number[]][] = [
  ["Whole Bible", ALL_BOOKS],
  ["Old Testament", OLD_TESTAMENT],
  ["New Testament", NEW_TESTAMENT],
  ["Gospels", GOSPELS],
];

function Settings({
  cfg,
  today,
  booksOpen,
  setBooksOpen,
  choose,
  edit,
  note,
}: {
  cfg: PlanConfig;
  today: number;
  booksOpen: boolean;
  setBooksOpen: (v: boolean) => void;
  choose: (key: string) => void;
  edit: (patch: Partial<PlanConfig>) => void;
  note: string | null;
}) {
  const cyc = cycleByKey(cfg.k)!;
  const inGroup = inGroupPlan(cfg);
  // Someone on a plan that was turned off still sees it.
  const plans = cyc.plan.active ? CHALLENGE_PLANS : [...CHALLENGE_PLANS, cyc.plan];
  const now = currentCycle(cyc.plan, today);
  const cycles = [now, nextCycle(now)];
  if (!cycles.some((c) => c.key === cyc.key)) cycles.push(cyc);
  const preset = BOOK_SETS.find(([, b]) => same(b, cfg.books));

  const flip = (list: number[], n: number, what: string) => {
    const next = list.includes(n) ? list.filter((x) => x !== n) : [...list, n].sort((a, b) => a - b);
    if (!next.length) toast.message(`Keep at least one ${what}.`);
    return next.length ? next : list;
  };

  return (
    <div className="space-y-6">
      <section data-guide="plan" className="space-y-3">
        <div>
          <h2 className="text-base font-semibold">Group plan</h2>
          {note && <p className="text-sm text-muted-foreground">{note}</p>}
        </div>
        {/* Three across, with the last row filled. */}
        <div role="group" aria-label="Plan" className="grid grid-cols-6 gap-1.5">
          {plans.map((p, i) => (
            <Pill
              key={p.id}
              className={cn("px-0", ["col-span-2", "col-span-6", "col-span-3"][i < plans.length - (plans.length % 3) ? 0 : plans.length % 3])}
              on={p.id === cyc.plan.id}
              onClick={() => {
                const c = currentCycle(p, today);
                choose((c.end - today < 14 ? nextCycle(c) : c).key);
              }}
            >
              {p.name}
            </Pill>
          ))}
        </div>
        <Choices
          label={`${cyc.plan.name} dates`}
          rows={cycles.map((c) => ({
            key: c.key,
            name: `${shortDate(c.start)} to ${shortDate(c.end, true)}`,
            note: c.end < today ? "Ended" : c.start > today ? "Upcoming" : "Now",
            on: c.key === cyc.key,
            pick: () => choose(c.key),
          }))}
        />
        {inGroup ? (
          <p className="text-sm text-muted-foreground">
            The goal is the whole Bible by {shortDate(cyc.end, true)}. Read it in any order, on any days, and finish
            early if you like. You&apos;re still in the group&apos;s plan.
          </p>
        ) : (
          <div className="space-y-2 text-sm">
            <p>
              This is your own plan, not the group&apos;s {cyc.plan.name} plan, because{" "}
              {cfg.books.length < ALL_BOOKS.length
                ? "it leaves out some books"
                : `it goes outside ${shortDate(cyc.start)} to ${shortDate(cyc.end, true)}`}
              .
            </p>
            <Button
              variant="outline"
              size="sm"
              className="relative z-10"
              onClick={() =>
                edit({
                  books: [...ALL_BOOKS],
                  start: cfg.start >= cyc.start && cfg.start <= cyc.end ? cfg.start : cyc.start,
                  end: cfg.end <= cyc.end && cfg.end >= cyc.start ? cfg.end : cyc.end,
                })
              }
            >
              Make it the group&apos;s plan
            </Button>
          </div>
        )}
      </section>

      <div className="flex min-h-[calc(3.5rem+1px)] items-center justify-between gap-3 border-t border-foreground/15 pt-6">
        <h2 className="text-base font-semibold">Customize</h2>
        {inGroup && isCustomized(cfg) && (
          <Button variant="outline" size="sm" className="relative z-10" onClick={() => edit(freshConfig(cyc))}>
            Reset changes
          </Button>
        )}
      </div>

      <Field label="Order">
        <Choices
          label="Order"
          rows={(Object.keys(ORDERS) as Order[]).map((o) => ({
            key: o,
            name: ORDERS[o],
            on: cfg.order === o,
            pick: () => edit({ order: o }),
          }))}
        />
      </Field>

      <Field label="Reading days">
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((w, i) => (
            <Pill key={w} aria-label={w} on={cfg.days.includes(i)} className="px-0" onClick={() => edit({ days: flip(cfg.days, i, "day") })}>
              {w.slice(0, 2)}
            </Pill>
          ))}
        </div>
      </Field>

      <Field label="Add to every day">
        <div className="flex flex-col items-start">
          <CheckRow on={cfg.psalm} label="One psalm" onChange={(psalm) => edit({ psalm, rb: cfg.rb })} />
          <CheckRow on={cfg.proverb} label="The proverb for that date" onChange={(proverb) => edit({ proverb, rb: cfg.rb })} />
        </div>
      </Field>

      <Field label="Dates">
        <div className="relative z-10 flex gap-2">
          <DateButton
            label="Start"
            value={cfg.start}
            today={today}
            onChange={(d) => {
              const length = cfg.end - cfg.start;
              edit({ start: d, end: cfg.end < d || cfg.end - d >= MAX_PLAN_DAYS ? d + length : cfg.end });
            }}
          />
          <DateButton
            label="Finish"
            value={cfg.end}
            min={cfg.start}
            max={cfg.start + MAX_PLAN_DAYS - 1}
            today={today}
            onChange={(d) => edit({ end: d })}
          />
        </div>
        {today > cfg.start && today < cfg.end && !cfg.rb && (
          <Button variant="outline" size="sm" className="relative z-10" onClick={() => edit({ start: today })}>
            Start today, finish {shortDate(cfg.end)}
          </Button>
        )}
      </Field>

      <Field label="Books">
        <div className="grid grid-cols-2 gap-1.5">
          {BOOK_SETS.map(([name, books]) => (
            <Pill key={name} className="px-0" on={preset?.[0] === name} onClick={() => edit({ books: [...books] })}>
              {name}
            </Pill>
          ))}
          <Pill className="col-span-2" on={!preset} aria-expanded={booksOpen} onClick={() => setBooksOpen(!booksOpen)}>
            {preset ? "Choose books" : `${count(cfg.books.length, "book")} chosen`}
          </Pill>
        </div>
        {booksOpen && (
          <div className="relative z-10 max-h-72 space-y-3 overflow-y-auto rounded-lg border border-foreground/15 p-3">
            {BOOK_SETS.slice(1, 3).map(([name, books]) => (
              <div key={name} className="space-y-1.5">
                <p className="text-xs text-muted-foreground">{name}</p>
                <div className="flex flex-wrap gap-1">
                  {books.map((b) => (
                    <Pill key={b} on={cfg.books.includes(b)} className="px-2.5 py-1 text-xs" onClick={() => edit({ books: flip(cfg.books, b, "book") })}>
                      {bookName(b)}
                    </Pill>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Field>
    </div>
  );
}

/* ---------- views ---------- */

function DayList({
  days,
  today,
  read,
  chapterUrl,
  onToggle,
  busy,
}: {
  days: PlanDay[];
  today: number;
  read: ReadonlySet<number>;
  chapterUrl: (x: number) => string;
  onToggle: ((d: PlanDay) => void) | null;
  busy: boolean;
}) {
  const months = new Map<string, PlanDay[]>();
  for (const d of days) {
    const { y, m } = dateOf(d.d);
    const k = `${MONTHS[m]} ${y}`;
    months.set(k, [...(months.get(k) ?? []), d]);
  }
  return (
    <div className="space-y-6">
      {[...months].map(([name, list]) => (
        <section key={name} data-month={monthKey(list[0].d)}>
          <h3 className="mb-1 font-semibold">{name}</h3>
          <ul className="divide-y divide-foreground/10">
            {list.map((d) => {
              const done = isDayRead(d, read);
              return (
                <li key={d.d} className={cn("flex items-start gap-3 py-2 text-sm", d.d === today && "-mx-2 rounded-md bg-foreground/5 px-2")}>
                  {onToggle && d.ch.length > 0 ? (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={done}
                      aria-label={`${shortDate(d.d)} read`}
                      disabled={busy}
                      onClick={() => onToggle(d)}
                      className="-m-2 p-2"
                    >
                      <Box on={done} />
                    </button>
                  ) : (
                    onToggle && <span className="w-5" />
                  )}
                  <span className="w-20 shrink-0 text-muted-foreground tabular-nums">
                    {WEEKDAYS[dateOf(d.d).w].slice(0, 3)} {shortDate(d.d)}
                  </span>
                  <span className={cn("min-w-0 flex-1", done && "text-muted-foreground")}>
                    {dayRuns(d).length === 0
                      ? "Catch-up day"
                      : dayRuns(d).map((r, i) => (
                          <span key={i}>
                            {i > 0 && ", "}
                            <a {...readingLink(chapterUrl(r.a))} className="underline-offset-4 hover:underline">
                              {runText(r)}
                            </a>
                          </span>
                        ))}
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">{minutesText(d.words)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function MonthGrid({
  days,
  today,
  read,
  onPick,
}: {
  days: PlanDay[];
  today: number;
  read: ReadonlySet<number>;
  onPick: (d: number) => void;
}) {
  const by = new Map(days.map((d) => [d.d, d]));
  const a = dateOf(days[0].d);
  const z = dateOf(days[days.length - 1].d);
  const months: number[] = [];
  for (let k = a.y * 12 + a.m; k <= z.y * 12 + z.m; k++) months.push(k);
  return (
    <div className="space-y-8">
      {months.map((k) => {
        const y = Math.floor(k / 12);
        const m = k % 12;
        const first = dayNumber(y, m, 1);
        const length = dayNumber(y, m + 1, 0) - first + 1;
        return (
          <section key={k} data-month={days.some((d) => monthKey(d.d) === k) ? k : undefined}>
            <h3 className="mb-2 font-semibold">{MONTHS[m]} {y}</h3>
            <div className="grid grid-cols-7 gap-1">
              {WEEKDAYS.map((w) => (
                <span key={w} className="pb-1 text-center text-xs text-muted-foreground">{w.slice(0, 2)}</span>
              ))}
              {Array.from({ length }, (_, i) => {
                const d = by.get(first + i);
                const at = i === 0 ? { gridColumnStart: dateOf(first).w + 1 } : undefined;
                const ring = first + i === today && "ring-2 ring-primary";
                if (!d) {
                  return (
                    <span key={i} style={at} className={cn("min-h-14 rounded-md p-1 text-xs text-muted-foreground/60 sm:min-h-20 sm:p-1.5", ring)}>
                      {i + 1}
                    </span>
                  );
                }
                const done = isDayRead(d, read);
                return (
                  <button
                    key={i}
                    type="button"
                    style={at}
                    onClick={() => onPick(d.d)}
                    aria-label={`${shortDate(d.d)}: ${dayText(d) || "Catch-up day"}${done ? ", read" : ""}`}
                    className={cn(
                      "flex min-h-14 min-w-0 flex-col overflow-hidden rounded-md border border-foreground/10 p-1 text-left text-xs transition-colors hover:bg-foreground/10 sm:min-h-20 sm:p-1.5",
                      done && "bg-foreground/10 text-muted-foreground",
                      ring
                    )}
                  >
                    <span className="flex w-full items-center justify-between font-medium">
                      {i + 1}
                      {done && <Check className="h-3 w-3" />}
                    </span>
                    <span className="mt-0.5 hidden break-words leading-tight sm:block">{dayText(d)}</span>
                    <span className="mt-0.5 truncate text-[0.5625rem] leading-tight sm:hidden">
                      {d.ch.length ? bookName(CHAPTERS[d.ch[0]].b) : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
