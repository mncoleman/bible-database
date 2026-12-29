"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CalendarDialog } from "@/components/plan/calendar-dialog";
import { DateInput } from "@/components/date-input";
import { ConfirmButton } from "@/components/social/confirm-button";
import { BigButton, Bar, CheckCircle, Choice, List, Loading, Page, Row, Sheet, Surface } from "@/components/simple/ui";
import { useReading } from "@/hooks/use-reading";
import { useAutoSavePlan, useRemoveReadingPlan, useSaveReadingPlan } from "@/hooks/use-reading-plan";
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
  countsFrom,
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
  planTitle,
  readingStyle,
  rebalance,
  shortDate,
  toHash,
  toIso,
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

type Part = "length" | "order" | "days" | "books" | "share";

/** The plan as a few plain choices. Each opens on its own. */
export function SimplePlan() {
  const r = useReading();
  const save = useSaveReadingPlan();
  const remove = useRemoveReadingPlan();
  const autoSave = useAutoSavePlan();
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
      <BigButton disabled={save.isPending} onClick={() => store(shared)}>{cfg ? "Switch to this plan" : "Follow this plan"}</BigButton>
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
  /** Changes to a plan they're already on save by themselves, with an Undo. */
  const change = (next: PlanConfig) => {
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
          <p className="text-muted-foreground">{r.waiting ? `${shortDate(cfg.start)} to ${shortDate(cfg.end, true)}` : `Ends ${shortDate(cfg.end, true)}`}</p>
        </div>
        <Bar percent={percent} label="Plan progress" />
        <p className="text-sm text-muted-foreground">{Math.floor(percent)}% read</p>
      </Surface>

      <List title="Change">
        <Row label="Length" value={inGroupPlan(cfg) ? cycleByKey(cfg.k)!.plan.name : `To ${shortDate(cfg.end)}`} onClick={() => setPart("length")} />
        <Row label="Order" value={ORDER_NAMES[cfg.order]} onClick={() => setPart("order")} />
        <Row label="Days" value={daysName(cfg.days)} onClick={() => setPart("days")} />
        <Row label="Books" value={set ? set[0] : `${cfg.books.length} books`} onClick={() => setPart("books")} />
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
          text="Your reading log stays."
          confirm="Stop plan"
          onConfirm={() => remove.mutate(undefined, { onSuccess: () => toast.success("Plan removed"), onError: (e) => toast.error(e.message) })}
        >
          Stop this plan
        </ConfirmButton>
      </div>

      <Sheet open={part === "length"} onClose={() => setPart(null)} title="Length">
        <LengthChoice today={today} cfg={cfg} busy={false} read={r.read} onSave={change} />
      </Sheet>
      {(part === "order" || part === "days" || part === "books") && (
        <EditSheet part={part} cfg={cfg} onClose={() => setPart(null)} onSave={edit} />
      )}
      <Sheet open={part === "share"} onClose={() => setPart(null)} title="Share or save">
        <List>
          <Row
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
          <li className="px-5 py-3.5">
            <CalendarDialog onDownload={() => download("bible-reading-plan.ics", "text/calendar", toIcs(cfg.k, built))} />
          </li>
          <Row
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
          <Row label="Spreadsheet" trail={null} onClick={() => download("bible-reading-plan.csv", "text/csv", toCsv(built, r.read))} />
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

function LengthChoice({
  today,
  cfg,
  busy,
  read,
  onSave,
}: {
  today: number;
  cfg: PlanConfig | null;
  busy: boolean;
  read: ReadonlySet<number>;
  onSave: (c: PlanConfig) => void;
}) {
  const group = cfg && inGroupPlan(cfg) ? cycleByKey(cfg.k)! : null;
  const [picked, setPicked] = useState<string>(group?.key ?? (cfg ? "own" : ""));
  const [end, setEnd] = useState(toIso(cfg && !group && cfg.end > today ? cfg.end : today + 364));
  const keep = cfg ? { order: cfg.order, days: cfg.days, psalm: cfg.psalm, proverb: cfg.proverb } : {};
  const books = cfg?.books ?? ALL_BOOKS;

  const cycles = CHALLENGE_PLANS.map((p) => (group && group.plan.id === p.id && group.end >= today ? group : cycleToJoin(p, today)));
  // Close enough to choose by. The exact days are worked out when it's saved.
  const perDay = (start: number, finish: number, all: boolean) => {
    const counts = today > start ? (x: number) => !read.has(x) : () => true;
    const words = CHAPTERS.reduce((n, c, x) => n + ((all || books.includes(c.b)) && counts(x) ? c.w : 0), 0);
    return `${Math.max(1, Math.round(words / (finish - Math.max(start, today) + 1) / WORDS_PER_MINUTE))} min a day`;
  };
  const finish = fromIso(end);
  const valid = finish !== null && finish > today && finish - today < MAX_PLAN_DAYS;

  const own = (day: number): PlanConfig => {
    const start = cfg && !group && cfg.start <= today && day - cfg.start < MAX_PLAN_DAYS ? cfg.start : today;
    return { ...(cfg ?? defaultConfig(today)), books, start, end: day, rb: null };
  };

  const submit = () => {
    if (picked === "own") {
      if (!valid) return void toast.error("Choose a later finish date, up to three years out.");
      return onSave(own(finish!));
    }
    onSave({ ...freshConfig(cycleByKey(picked)!), ...keep });
  };

  return (
    <div className="space-y-5">
      <List title="With the group">
        {cycles.map((c) => (
          <Choice
            key={c.key}
            on={picked === c.key}
            label={c.plan.name}
            note={`${c.start > today ? `Starts ${shortDate(c.start)}` : `Ends ${shortDate(c.end)}`} · ${perDay(c.start, c.end, true)}`}
            onClick={() => {
              setPicked(c.key);
              if (cfg && c.key !== group?.key) onSave({ ...freshConfig(c), ...keep });
            }}
          />
        ))}
      </List>
      <List title="On your own">
        <Choice on={picked === "own"} label="Pick a finish date" note={picked === "own" && valid ? perDay(today - 1, finish!, false) : undefined} onClick={() => setPicked("own")} />
        {picked === "own" && (
          <li className="px-4 py-4">
            <label htmlFor="finish" className="sr-only">Finish date</label>
            <DateInput
              id="finish"
              value={end}
              min={toIso(today + 1)}
              onChange={(v) => {
                setEnd(v);
                const day = fromIso(v);
                if (cfg && day !== null && day > today && day - today < MAX_PLAN_DAYS) onSave(own(day));
              }}
            />
          </li>
        )}
      </List>
      {!cfg && picked && (
        <SaveBar>
          <BigButton disabled={busy} onClick={submit}>{busy ? "Saving…" : "Start this plan"}</BigButton>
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
  <div className="sticky bottom-0 -mx-5 bg-background px-5 pt-2 pb-1">{children}</div>
);
