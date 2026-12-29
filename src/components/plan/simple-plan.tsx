"use client";

import { Fragment, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { CalendarDialog } from "@/components/plan/calendar-dialog";
import { DateInput } from "@/components/date-input";
import { ConfirmButton } from "@/components/social/confirm-button";
import { BigButton, Bar, CheckCircle, Choice, List, Loading, Page, Row, Sheet, Surface, rowClass } from "@/components/simple/ui";
import { Icon } from "@/components/simple/icons";
import { Input } from "@/components/ui/input";
import { useReading } from "@/hooks/use-reading";
import { useAutoSavePlan, usePlanSchedule, useRemoveReadingPlan, useSaveReadingPlan } from "@/hooks/use-reading-plan";
import { finishAt, versesADay } from "@/lib/plan/pace";
import { download, toCsv, toIcs, toPdf } from "@/lib/plan/export";
import {
  ALL_BOOKS,
  CHALLENGE_PLANS,
  CHAPTERS,
  GOSPELS,
  MAX_PLAN_DAYS,
  NEW_TESTAMENT,
  OLD_TESTAMENT,
  ORDERS,
  WEEKDAYS,
  WORDS_PER_MINUTE,
  buildPlan,
  count,
  countsFrom,
  currentCycle,
  cycleByKey,
  cycleToJoin,
  dateOf,
  dayText,
  defaultConfig,
  freshConfig,
  fromHash,
  fromIso,
  inGroupPlan,
  minutesText,
  nextCycle,
  planTitle,
  readingStyle,
  rebalance,
  shortDate,
  toHash,
  toIso,
  type ChallengePlan,
  type Cycle,
  type Order,
  type PlanConfig,
} from "@/lib/plan/plan";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const BOOK_SETS: [string, number[]][] = [
  ["Whole Bible", ALL_BOOKS],
  ["Old Testament", OLD_TESTAMENT],
  ["New Testament", NEW_TESTAMENT],
  ["Gospels", GOSPELS],
];

const daysName = (days: number[]) =>
  days.length === 7
    ? "Every day"
    : same(days, [1, 2, 3, 4, 5])
      ? "Weekdays"
      : days.map((d) => WEEKDAYS[d].slice(0, 3)).join(", ");

type Part = "length" | "order" | "days" | "books" | "share" | "schedule";

/** The plan as a few plain choices. Each opens on its own. */
export function SimplePlan() {
  const r = useReading();
  const save = useSaveReadingPlan();
  const remove = useRemoveReadingPlan();
  const autoSave = useAutoSavePlan();
  const { queue, change: schedule, busy: scheduling } = usePlanSchedule();
  /** A later plan picked while one is going on: now, or after it? */
  const [later, setLater] = useState<PlanConfig | null>(null);
  const [lined, setLined] = useState<PlanConfig | null>(null);
  const [part, setPart] = useState<Part | null>(null);
  // A shared link carries its plan after the #.
  const [shared, setShared] = useState<PlanConfig | null>(null);
  useEffect(() => {
    const take = () => {
      const cfg = fromHash(window.location.hash);
      if (!cfg) return;
      window.history.replaceState(null, "", window.location.pathname);
      setShared(cfg);
    };
    take();
    window.addEventListener("hashchange", take);
    return () => window.removeEventListener("hashchange", take);
  }, []);

  const back = { href: "/metrics", label: "You" };
  if (r.loading || r.today === null) return <Page title="Reading plan" back={back}><Loading /></Page>;
  const today = r.today;
  const cfg = r.plan;

  const store = (next: PlanConfig, message = "Plan saved") => {
    // Part way through, only what's still unread is laid out again.
    const from = toIso(countsFrom(next));
    const started = !next.rb && today > countsFrom(next) && r.read.size > 0 && toIso(today) >= from;
    save.mutate(
      { config: (started && rebalance(next, r.read, today)) || next, setGoal: true },
      {
        onSuccess: () => {
          toast.success(message);
          setPart(null);
          setShared(null);
        },
        onError: (e) => toast.error(e.message),
      }
    );
  };

  const sharedSheet = shared && !same(shared, cfg) && (
    <Sheet open onClose={() => setShared(null)} title={planTitle(shared)} note={`${shortDate(shared.start, true)} to ${shortDate(shared.end, true)}`}>
      <BigButton
        disabled={save.isPending}
        onClick={() => {
          // One for later doesn't have to end the one going on.
          if (!cfg || shared.start <= today || cfg.start > today || cfg.end < today) return store(shared);
          setLater(shared);
          setShared(null);
        }}
      >
        {cfg ? "Choose this plan" : "Follow this plan"}
      </BigButton>
    </Sheet>
  );

  if (!cfg) {
    return (
      <Page title="Choose a plan" back={back}>
        <LengthChoice today={today} cfg={null} busy={save.isPending} read={r.read} onSave={store} />
        {sharedSheet}
      </Page>
    );
  }

  const built = r.built!;
  const upcoming = built.days.filter((d) => d.d >= today).slice(0, 7);
  const done = r.waiting ? 0 : built.all.filter((x) => r.read.has(x)).length;
  const percent = (done / Math.max(1, built.all.length)) * 100;
  const set = BOOK_SETS.find(([, b]) => same(b, cfg.books));
  const running = cfg.start <= today && today <= cfg.end;
  const lastEnd = Math.max(today, cfg.end, ...queue.map((c) => c.end));
  const lineUp = (next: PlanConfig) =>
    schedule(
      { add: next },
      {
        onSuccess: () => {
          setLater(null);
          setPart(null);
          toast.success(`Scheduled for ${shortDate(next.start, true)}`, {
            id: "plan-schedule",
            duration: 6000,
            action: { label: "Undo", onClick: () => schedule({ remove: next.start }) },
          });
        },
      }
    );
  /** Changes to a plan they're already on save by themselves, with an Undo. */
  const change = (next: PlanConfig) => {
    if (running && next.start > today) {
      setPart(null);
      return setLater(next);
    }
    replace(next);
  };
  const replace = (next: PlanConfig) => {
    const started = !next.rb && today > countsFrom(next) && r.read.size > 0;
    const ready = (started && rebalance(next, r.read, today)) || next;
    if (!buildPlan(ready).days.length) return void toast.error("There are no reading days left. Choose a later finish date.");
    autoSave(cfg, ready);
  };
  const edit = (patch: Partial<PlanConfig>) => change({ ...cfg, rb: null, ...patch });

  return (
    <Page title="Reading plan" back={back}>
      <Surface className="space-y-4 p-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{planTitle(cfg).replace(/ \(.*/, "")}</h2>
          {inGroupPlan(cfg) && cfg.end >= today && <p className="mt-1 font-medium text-success-text">You&apos;re in this plan</p>}
          <p className="mt-1 text-muted-foreground">{readingStyle(cfg)}</p>
          <p className="text-muted-foreground">About {count(versesADay(cfg), "verse")} a day</p>
          <p className="text-muted-foreground">{r.waiting ? `${shortDate(cfg.start)} to ${shortDate(cfg.end, true)}` : `Ends ${shortDate(cfg.end, true)}`}</p>
        </div>
        <Bar percent={percent} label="Plan progress" />
        <p className="text-sm text-muted-foreground">{Math.floor(percent)}% read</p>
      </Surface>

      <List title="Change">
        <Row label="Length and dates" value={inGroupPlan(cfg) ? cycleByKey(cfg.k)!.plan.name : `To ${shortDate(cfg.end)}`} onClick={() => setPart("length")} />
        <Row label="Order" value={ORDER_NAMES[cfg.order]} onClick={() => setPart("order")} />
        <Row label="Days" value={daysName(cfg.days)} onClick={() => setPart("days")} />
        <Row label="Books" value={set ? set[0] : `${cfg.books.length} books`} onClick={() => setPart("books")} />
      </List>

      <List title="Scheduled">
        {queue.map((c) => (
          <Row key={c.start} label={planTitle(c).replace(/ \(.*/, "")} note={`Starts ${shortDate(c.start, true)}, ends ${shortDate(c.end, true)}`} onClick={() => setLined(c)} />
        ))}
        <Row
          label="Schedule a plan"
          note={queue.length ? undefined : "Line up what comes after this one"}
          trail={<Plus aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />}
          onClick={() => setPart("schedule")}
        />
      </List>

      {upcoming.length > 0 && (
        <List title="Coming up">
          {upcoming.map((d) => (
            <Row key={d.d} label={dayText(d) || "Catch-up day"} note={`${d.d === today ? "Today" : `${WEEKDAYS[dateOf(d.d).w].slice(0, 3)}, ${shortDate(d.d)}`}${d.words ? ` · ${minutesText(d.words)}` : ""}`} />
          ))}
          <Row label="See every day" href="/plan/days" />
        </List>
      )}

      <List>
        <Row label="Share or save" onClick={() => setPart("share")} />
      </List>
      <div className="text-center">
        <ConfirmButton
          variant="ghost"
          className="text-destructive"
          title="Stop following this plan?"
          text={queue.length ? `Your reading log stays. The ${planTitle(queue[0])}, starting ${shortDate(queue[0].start, true)}, takes its place.` : "Your reading log stays."}
          confirm="Stop plan"
          onConfirm={() => remove.mutate(undefined, { onSuccess: () => toast.success("Plan removed"), onError: (e) => toast.error(e.message) })}
        >
          Stop this plan
        </ConfirmButton>
      </div>

      <Sheet open={part === "length"} onClose={() => setPart(null)} title="Length and dates">
        <LengthChoice today={today} cfg={cfg} busy={false} read={r.read} onSave={change} />
      </Sheet>
      <Sheet open={part === "schedule"} onClose={() => setPart(null)} title="Schedule a plan" note="It takes over on its start date.">
        <LengthChoice today={today} cfg={null} from={cfg} after={lastEnd} taken={[cfg.start, ...queue.map((c) => c.start)]} busy={scheduling} read={r.read} onSave={lineUp} />
      </Sheet>
      <Sheet
        open={!!later}
        onClose={() => setLater(null)}
        title={later ? `${planTitle(later).replace(/ \(.*/, "")} from ${shortDate(later.start, true)}` : ""}
        note={`You're still on the ${planTitle(cfg)} until ${shortDate(cfg.end)}.`}
      >
        <div className="grid gap-2.5">
          <BigButton disabled={scheduling} onClick={() => later && lineUp(later)}>Schedule it</BigButton>
          <BigButton
            className="border border-border bg-(--glass-bg) text-foreground"
            onClick={() => {
              if (later) replace(later);
              setLater(null);
            }}
          >
            Replace the current plan now
          </BigButton>
        </div>
      </Sheet>
      <Sheet open={!!lined} onClose={() => setLined(null)} title={lined ? planTitle(lined).replace(/ \(.*/, "") : ""}>
        {lined && (
          <>
            <p className="text-muted-foreground">
              {shortDate(lined.start, true)} to {shortDate(lined.end, true)}
              <br />
              {readingStyle(lined)}
            </p>
            <BigButton
              className="border border-border bg-(--glass-bg) text-foreground"
              disabled={scheduling}
              onClick={() =>
                schedule(
                  { remove: lined.start },
                  {
                    onSuccess: () => {
                      setLined(null);
                      toast.success("Taken off the schedule", { id: "plan-schedule", duration: 6000, action: { label: "Undo", onClick: () => schedule({ add: lined }) } });
                    },
                  }
                )
              }
            >
              Remove from schedule
            </BigButton>
          </>
        )}
      </Sheet>
      {(part === "order" || part === "days" || part === "books") && (
        <EditSheet part={part} cfg={cfg} onClose={() => setPart(null)} onSave={edit} />
      )}
      <Sheet open={part === "share"} onClose={() => setPart(null)} title="Share or save">
        <List>
          <Row
            lead={<Icon name="link" />}
            label="Copy link"
            trail={null}
            onClick={async () => {
              const url = `${window.location.origin}/plan#${toHash(cfg)}`;
              try {
                await navigator.clipboard.writeText(url);
                toast.success("Link copied");
              } catch {
                toast.message("Copy this link", { description: url, duration: 15000 });
              }
            }}
          />
          <li>
            <CalendarDialog
              onDownload={() => download("bible-reading-plan.ics", "text/calendar", toIcs(cfg.k, built))}
              trigger={
                <button type="button" className={rowClass}>
                  <Icon name="addDate" />
                  <span className="flex-1">Add to calendar</span>
                </button>
              }
            />
          </li>
          <Row
            lead={<Icon name="pdf" />}
            label="PDF"
            trail={null}
            onClick={async () => {
              try {
                download("bible-reading-plan.pdf", "application/pdf", (await toPdf(cfg, built, r.read)) as BlobPart);
              } catch {
                toast.error("The PDF could not be made. Check your connection and try again.");
              }
            }}
          />
          <Row lead={<Icon name="sheet" />} label="Spreadsheet" trail={null} onClick={() => download("bible-reading-plan.csv", "text/csv", toCsv(built, r.read))} />
        </List>
      </Sheet>
      {sharedSheet}
    </Page>
  );
}

/** Short enough to sit on one line. */
const ORDER_NAMES: Record<Order, string> = {
  bible: "Straight through",
  chrono: "Chronological",
  nt: "New first",
  both: "Old and New",
  three: "Three a day",
  hebrew: "Hebrew order",
};

const ORDER_NOTES: Record<Order, string> = {
  bible: "Genesis to Revelation",
  chrono: "As events happened",
  nt: "New Testament, then Old",
  both: "Some of each, every day",
  three: "Old, New and Psalms",
  hebrew: "Law, Prophets, Writings",
};

/** This time around and the next few, with the chosen one always among them. */
function comingUp(plan: ChallengePlan, today: number, chosen: Cycle | null, skip?: (c: Cycle) => boolean): Cycle[] {
  const list: Cycle[] = [];
  for (let c = currentCycle(plan, today); list.length < 4; c = nextCycle(c)) if (!skip?.(c)) list.push(c);
  if (chosen && !list.some((c) => c.key === chosen.key)) list.push(chosen);
  return list.sort((a, b) => a.start - b.start);
}

function LengthChoice({
  today,
  cfg,
  from = cfg,
  after,
  taken = [],
  busy,
  read,
  onSave,
}: {
  today: number;
  /** The plan being changed. Null for a new one, which takes a button. */
  cfg: PlanConfig | null;
  /** Whose order, days and books a new one starts with. */
  from?: PlanConfig | null;
  /** Lining one up: it starts after today, by default after this day. */
  after?: number;
  /** Days another plan already starts. */
  taken?: number[];
  busy: boolean;
  read: ReadonlySet<number>;
  onSave: (c: PlanConfig) => void;
}) {
  const group = cfg && inGroupPlan(cfg) ? cycleByKey(cfg.k)! : null;
  const [picked, setPicked] = useState<string>(group?.key ?? (cfg ? "own" : ""));
  const mine = cfg && !group && cfg.end > today ? cfg : null;
  const [begin, setBegin] = useState(toIso(mine?.start ?? (after !== undefined ? after + 1 : today)));
  const [end, setEnd] = useState(toIso(mine?.end ?? (after ?? today) + (after !== undefined ? 365 : 364)));
  const keep = from ? { order: from.order, days: from.days, psalm: from.psalm, proverb: from.proverb } : {};
  const books = from?.books ?? ALL_BOOKS;
  const skip = after === undefined ? undefined : (c: Cycle) => c.start <= today || taken.includes(c.start);
  /** Saving waits for a button: it asks whether to replace the current plan. */
  const asks = (c: PlanConfig | null) => !!cfg && !!c && cfg.start <= today && today <= cfg.end && c.start > today;
  const cycle = cycleByKey(picked);

  // Close enough to choose by. The exact days are worked out when it's saved.
  const perDay = (start: number, finish: number, all: boolean) => {
    const counts = today > start ? (x: number) => !read.has(x) : () => true;
    const words = CHAPTERS.reduce((n, c, x) => n + ((all || books.includes(c.b)) && counts(x) ? c.w : 0), 0);
    return `${Math.max(1, Math.round(words / (finish - Math.max(start, today) + 1) / WORDS_PER_MINUTE))} min a day`;
  };

  const pick = (c: Cycle) => {
    setPicked(c.key);
    if (cfg && c.key !== group?.key) onSave({ ...freshConfig(c), ...keep });
  };

  /** Their own dates as a plan, or null while they don't make one. */
  const own = (first: string, last: string): PlanConfig | null => {
    const start = fromIso(first);
    const finish = fromIso(last);
    if (start === null || finish === null || finish <= today || finish <= start || finish - start >= MAX_PLAN_DAYS) return null;
    if (after !== undefined && (start <= today || taken.includes(start))) return null;
    return { ...(from ?? defaultConfig(today)), books, start, end: finish, rb: null };
  };
  const dates = own(begin, end);
  const setDates = (first: string, last: string) => {
    setBegin(first);
    setEnd(last);
    const next = own(first, last);
    if (cfg && next && !asks(next)) onSave(next);
  };

  /** While it's being typed. Otherwise it's what the dates come to. */
  const [verses, setVerses] = useState<string | null>(null);
  const setPace = (typed: string) => {
    setVerses(typed);
    const n = Number(typed);
    const start = fromIso(begin);
    if (!Number.isInteger(n) || n < 1 || start === null) return;
    const finish = finishAt({ ...(from ?? defaultConfig(today)), books, start }, n);
    if (finish === null) return void toast.error("That would take more than three years. Try a higher number.", { id: "pace" });
    setDates(begin, toIso(Math.max(finish, start + 1, today + 1)));
  };

  const submit = () => {
    if (picked !== "own") return onSave({ ...freshConfig(cycleByKey(picked)!), ...keep });
    if (!dates) return void toast.error("Choose a finish after the start, up to three years out.");
    onSave(dates);
  };

  return (
    <div className="space-y-5">
      <List title="With the group">
        {CHALLENGE_PLANS.map((p) => {
          const on = cycle?.plan.id === p.id;
          const usual =
            after !== undefined
              ? (comingUp(p, today, null, skip).find((c) => c.start > after) ?? comingUp(p, today, null, skip)[0])
              : group?.plan.id === p.id && group.end >= today
                ? group
                : cycleToJoin(p, today);
          return (
            <Fragment key={p.id}>
              <Choice on={on} label={p.name} note={perDay(usual.start, usual.end, true)} onClick={() => !on && pick(usual)} />
              {on && (
                <li className="bg-foreground/4">
                  <ul aria-label={`${p.name} dates`} className="divide-y divide-border pl-5">
                    {comingUp(p, today, cycle, skip).map((c) => (
                      <Choice
                        key={c.key}
                        on={c.key === picked}
                        label={`${shortDate(c.start)} to ${shortDate(c.end, true)}`}
                        note={c.start > today ? `Starts in ${count(c.start - today, "day")}` : c.end < today ? "Ended" : `Going on now, ${count(c.end - today + 1, "day")} left`}
                        onClick={() => pick(c)}
                      />
                    ))}
                  </ul>
                </li>
              )}
            </Fragment>
          );
        })}
      </List>
      <List title="On your own">
        <Choice on={picked === "own"} label="Pick your own dates" note={picked === "own" && dates ? perDay(dates.start, dates.end, false) : undefined} onClick={() => setPicked("own")} />
        {picked === "own" && (
          <li className="grid gap-3 px-5 py-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <label htmlFor="start" className="text-sm text-muted-foreground">Start</label>
              <DateInput id="start" value={begin} onChange={(v) => setDates(v, end)} />
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="finish" className="text-sm text-muted-foreground">Finish</label>
              <DateInput id="finish" value={end} min={toIso(today + 1)} onChange={(v) => setDates(begin, v)} />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <label htmlFor="verses" className="text-sm text-muted-foreground">Verses a day</label>
              <Input
                id="verses"
                type="number"
                inputMode="numeric"
                min={1}
                className="h-11 text-base"
                value={verses ?? (dates ? versesADay(dates) : "")}
                onChange={(e) => setPace(e.target.value)}
                onBlur={() => setVerses(null)}
              />
              <p className="text-xs text-muted-foreground">Changing this moves the finish date.</p>
            </div>
            {!dates && (
              <p className="text-sm text-destructive sm:col-span-2" role="alert">
                Choose a finish after the start, up to three years out.
                {after !== undefined && " The start has to be after today, and on a day no other plan starts."}
              </p>
            )}
          </li>
        )}
      </List>
      {((!cfg && picked) || (picked === "own" && asks(dates))) && (
        <SaveBar>
          <BigButton disabled={busy} onClick={submit}>{busy ? "Saving…" : cfg ? "Continue" : after !== undefined ? "Schedule this plan" : "Start this plan"}</BigButton>
        </SaveBar>
      )}
    </div>
  );
}

type Draft = Pick<PlanConfig, "order" | "days" | "books" | "psalm" | "proverb">;

/** Each pick is saved as it's made. */
function EditSheet({
  part,
  cfg,
  onClose,
  onSave,
}: {
  part: "order" | "days" | "books";
  cfg: PlanConfig;
  onClose: () => void;
  onSave: (d: Draft) => void;
}) {
  const d: Draft = { order: cfg.order, days: cfg.days, books: cfg.books, psalm: cfg.psalm, proverb: cfg.proverb };
  const set = (patch: Partial<Draft>) => {
    if (patch.days && !patch.days.length) return void toast.message("Keep at least one day.");
    onSave({ ...d, ...patch });
  };
  return (
    <Sheet open onClose={onClose} title={{ order: "Order", days: "Days", books: "Books" }[part]}>
      {part === "order" && (
        <List>
          {(Object.keys(ORDERS) as Order[]).map((o) => (
            <Choice key={o} on={d.order === o} label={ORDERS[o]} note={ORDER_NOTES[o]} onClick={() => set({ order: o })} />
          ))}
        </List>
      )}
      {part === "days" && (
        <List>
          {WEEKDAYS.map((name, w) => (
            <Row
              key={name}
              label={name}
              pressed={d.days.includes(w)}
              trail={<CheckCircle on={d.days.includes(w)} />}
              onClick={() => set({ days: d.days.includes(w) ? d.days.filter((x) => x !== w) : [...d.days, w].sort((a, b) => a - b) })}
            />
          ))}
        </List>
      )}
      {part === "books" && (
        <>
          <List>
            {BOOK_SETS.map(([name, books]) => (
              <Choice key={name} on={same(books, d.books)} label={name} onClick={() => set({ books: [...books] })} />
            ))}
          </List>
          <List title="Every day, add">
            <Row label="A psalm" pressed={d.psalm} trail={<CheckCircle on={d.psalm} />} onClick={() => set({ psalm: !d.psalm })} />
            <Row label="A proverb" pressed={d.proverb} trail={<CheckCircle on={d.proverb} />} onClick={() => set({ proverb: !d.proverb })} />
          </List>
        </>
      )}
    </Sheet>
  );
}

/** Stays in view at the bottom of a long sheet. */
const SaveBar = ({ children }: { children: React.ReactNode }) => (
  <div className="sticky bottom-0 -mx-5 bg-popover px-5 pt-2 pb-1">{children}</div>
);
