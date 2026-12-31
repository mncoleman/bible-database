"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DayChapters } from "@/components/plan/day-card";
import { ChapterChecklist } from "@/components/simple/chapter-checklist";
import { ChapterLink } from "@/components/simple/chapter-link";
import { bigButton } from "@/components/simple/classes";
import { DaySheet } from "@/components/simple/day-sheet";
import { DayLine, Greeting, longDate } from "@/components/simple/greeting";
import { LogReading } from "@/components/simple/log-form";
import { PersonRow, byToday } from "@/components/simple/people";
import { PersonSheet } from "@/components/simple/person-sheet";
import { TabbedSurface } from "@/components/simple/tabbed-surface";
import { Week, WeekSkeleton } from "@/components/simple/week";
import { BigButton, List, Ring, Row, Shortcuts, Surface } from "@/components/simple/ui";
import { Arrange } from "@/components/teo/arrange";
import { SelectChapters } from "@/components/teo/select-chapters";
import { Button } from "@/components/ui/button";
import { usePlanSchedule } from "@/hooks/use-reading-plan";
import { useCatchUp } from "@/hooks/use-catch-up";
import { useChapterUrl } from "@/hooks/use-chapter-url";
import { useDayGoals } from "@/hooks/use-day-goals";
import { useCreateLogEntry, useLogEntries } from "@/hooks/use-log-entries";
import { useReading } from "@/hooks/use-reading";
import { useJoinChallenge, useSocial } from "@/hooks/use-social";
import { useUserSettings } from "@/hooks/use-user-settings";
import Bible from "@/lib/bible/bible";
import { getPickUpWhereYouLeftOff } from "@/lib/bible/recommendations";
import { dashboardBlocks, parseDashboard, type CardId } from "@/lib/dashboard";
import { paceFor } from "@/lib/plan/pace";
import { CHAPTERS, count, fromIso, minutesText, planTitle, shortDate, toIso } from "@/lib/plan/plan";
import type { LogEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

type R = ReturnType<typeof useReading>;
const quiet = "border border-border bg-(--glass-bg) text-foreground";
const smallButton =
  "h-10 shrink-0 whitespace-nowrap rounded-lg px-4 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:opacity-80 disabled:opacity-50";

/** The home page people arrange themselves. The first card carries the name,
 *  the date and Log reading, whichever card that is. */
export function TeoHome() {
  const r = useReading();
  const { data: settings } = useUserSettings();
  const { data: entries, isError } = useLogEntries();
  const { data: social, isLoading: socialLoading } = useSocial();
  const router = useRouter();
  const { join, busy: joining } = useJoinChallenge();
  const dashboard = parseDashboard(settings?.dashboard);

  // The layout says so, with a way to try again.
  if (isError && !entries) return null;
  if (r.loading || r.today === null || !entries || socialLoading) {
    return (
      <div role="status" aria-label="Loading" className="mx-auto mt-3 w-full max-w-xl lg:mt-4">
        <Greeting beside />
        {dashboard.week && <WeekSkeleton />}
        <div className="pr-[calc(8.52rem+15px)]">
          <DayLine today={r.today} />
        </div>
        <div className="h-96 animate-pulse rounded-xl bg-skeleton" />
      </div>
    );
  }

  const today = r.today;
  const cards: Record<CardId, React.ReactNode> = {
    goal: <GoalMeter r={r} entries={entries} counts={!dashboard.noCounts} />,
    completion: <CompletionMeter entries={entries} from={settings?.look_back_date ?? null} counts={!dashboard.noCounts} />,
    plan: <Reading r={r} />,
    checklist: <ChapterChecklist r={r} />,
    status: <Status r={r} entries={entries} />,
    groups: social?.groups.length ? <Groups groups={social.groups} /> : null,
    friends: social?.friends.length ? <Friends friends={social.friends} /> : null,
    readings: <Logged today={today} entries={entries} />,
    suggestions: <Suggested entries={entries} from={settings?.look_back_date ?? null} today={today} />,
    shortcuts: null,
  };
  // Left out here rather than drawn empty, so the first card is a real one.
  const empty: Partial<Record<CardId, boolean>> = {
    groups: !social?.groups.length,
    friends: !social?.friends.length,
    checklist: !r.chapters.length,
    status: !statusOf(r, entries),
    suggestions: !suggestion(entries, settings?.look_back_date ?? null),
    readings: !entries.some((e) => e.date === toIso(today)),
  };
  const blocks = dashboardBlocks({ ...dashboard, hidden: [...dashboard.hidden, ...(Object.keys(empty) as CardId[]).filter((id) => empty[id])] });
  const lead = blocks.findIndex((b) => b[0] !== "shortcuts");
  const draw = (block: CardId[], first: boolean) => {
    if (block[0] === "shortcuts") {
      return (
        <Shortcuts
          key="shortcuts"
          items={[
            { href: "/plan", label: "My plan", icon: "plan" },
            { href: "/settings#notifications", label: "Reminders", icon: "bell" },
            { href: "/groups#invite", label: "Invite", icon: "invite" },
          ]}
        />
      );
    }
    const meters = block[0] === "goal" || block[0] === "completion";
    const inside = meters ? (
      <div className="flex justify-between gap-3 px-4 py-3.5 sm:justify-start sm:gap-10">{block.map((id) => <Fragment key={id}>{cards[id]}</Fragment>)}</div>
    ) : (
      cards[block[0]]
    );
    return first ? (
      <TabbedSurface key={block[0]} beside={<DayLine today={today} />} tab={<LogReading today={today} />}>{inside}</TabbedSurface>
    ) : (
      <Surface key={block[0]} className="overflow-hidden">{inside}</Surface>
    );
  };

  return (
    <div className="relative mx-auto mt-3 w-full max-w-xl space-y-6 lg:mt-4">
      <Arrange dashboard={dashboard} className="absolute top-0 right-0 z-10" />
      <div>
        <Greeting beside />
        {dashboard.week && <Week r={r} today={today} />}
        {lead >= 0 ? draw(blocks[lead], true) : (
          <TabbedSurface beside={<DayLine today={today} />} tab={<LogReading today={today} />} className="p-6">
            <Link href="/plan" className={bigButton}>Reading plan</Link>
          </TabbedSurface>
        )}
      </div>
      {social?.challenge && (
        <List>
          <Row label={`Join ${social.challenge.name}`} disabled={joining} onClick={() => (social.profile.name ? join(social.challenge!.name) : router.push("/groups?join=challenge"))} />
        </List>
      )}
      {blocks.filter((_, i) => i !== lead).map((b) => draw(b, false))}
    </div>
  );
}

const Title = ({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-4 px-5 pt-5 pb-1">
    <h2 className="text-lg font-semibold tracking-tight">{children}</h2>
    {action}
  </div>
);

/** A ring that fills, with its percent inside. */
function Meter({ name, done, of, counts }: { name: string; done: number; of: number; counts: boolean }) {
  const percent = of > 0 ? Math.min(100, (done / of) * 100) : 0;
  const around = 2 * Math.PI * 52;
  const shown = percent > 0 && percent < 1 ? "<1" : Math.floor(percent);
  return (
    <div className="flex min-w-0 items-center gap-2">
      <div className="relative h-11 w-11 shrink-0" role="img" aria-label={`${name}: ${shown}%, ${done.toLocaleString()} of ${of.toLocaleString()} verses`}>
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle cx="60" cy="60" r="52" fill="none" strokeWidth="11" className="stroke-foreground/10" />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            strokeWidth="11"
            strokeLinecap="round"
            strokeDasharray={around}
            strokeDashoffset={around * (1 - percent / 100)}
            className={cn("transition-[stroke-dashoffset] duration-700 motion-reduce:transition-none", percent >= 100 ? "stroke-success" : "stroke-primary", !percent && "opacity-0")}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[0.6875rem] font-bold tabular-nums">{shown}%</span>
      </div>
      <div className="min-w-0">
        <h2 className="text-sm leading-tight font-semibold whitespace-nowrap">{name}</h2>
        {counts && (
          <p className="mt-0.5 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
            {done.toLocaleString()}
            {/* The smallest phones have no room for both. */}
            <span className="max-[359px]:hidden"> / {of.toLocaleString()}</span>
          </p>
        )}
      </div>
    </div>
  );
}

const rangesOf = (entries: LogEntry[]) => entries.map((e) => ({ startVerseId: e.start_verse_id, endVerseId: e.end_verse_id }));

function GoalMeter({ r, entries, counts }: { r: R; entries: LogEntry[]; counts: boolean }) {
  const goals = useDayGoals();
  const date = toIso(r.today!);
  const done = Bible.countUniqueRangeVerses(rangesOf(entries.filter((e) => e.date === date)));
  return <Meter name="Daily" done={done} of={goals.current(date)} counts={counts} />;
}

function CompletionMeter({ entries, from, counts }: { entries: LogEntry[]; from: string | null; counts: boolean }) {
  const done = useMemo(() => Bible.countUniqueRangeVerses(rangesOf(entries.filter((e) => !from || e.date >= from))), [entries, from]);
  return <Meter name="Bible" done={done} of={Bible.getTotalVerseCount()} counts={counts} />;
}

const NONE: ReadonlySet<number> = new Set();

/** The day's chapters: tap one to open it, hold or swipe to mark it. */
function Reading({ r }: { r: R }) {
  const url = useChapterUrl();
  const { catchUp, busy } = useCatchUp(r);
  const { queue } = usePlanSchedule();
  const [selecting, setSelecting] = useState(false);
  const [saving, setSaving] = useState(false);
  if (!r.plan || r.over || !r.day) {
    return (
      <div className="space-y-5 p-6">
        <h2 className="text-xl font-bold tracking-tight">{queue[0] ? `Next plan starts ${shortDate(queue[0].start)}` : r.plan ? "Plan finished" : "No plan"}</h2>
        <Link href="/plan" className={bigButton}>{queue[0] ? "See your plan" : "Choose a plan"}</Link>
      </div>
    );
  }
  const day = r.day;
  // Before the plan starts, its first day is already here to look at and open.
  if (r.waiting) {
    const wait = day.d - r.today!;
    const chapters = [...new Set([...day.ch, ...day.extra])];
    return (
      <div className="space-y-5 p-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{longDate(day.d)}</h2>
          <p className="text-muted-foreground">
            {wait === 1 ? "Starts tomorrow" : `Starts in ${count(wait, "day")}`}
            {day.words > 0 && ` · ${minutesText(day.words) || "under a minute"}`}
          </p>
        </div>
        <DayChapters
          day={day}
          read={NONE}
          chapterUrl={url}
          onToggleChapter={() => {
            toast.message("You can mark readings once the plan starts.", { id: "not-yet" });
            return false;
          }}
          holds
        />
        {chapters.length > 0 && <ChapterLink url={url(chapters[0])} className={bigButton}>Start reading</ChapterLink>}
      </div>
    );
  }
  const first = r.chapters.find((x) => !r.read.has(x));
  const started = r.chapters.some((x) => r.read.has(x));
  const left = r.chapters.filter((x) => !r.read.has(x)).reduce((n, x) => n + CHAPTERS[x].w, 0);
  const finished = first === undefined && r.chapters.length > 0;
  return (
    <div className="space-y-5 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{finished ? "All done for today" : day.d === r.today ? "Today's reading" : longDate(day.d)}</h2>
          {!finished && left > 0 && <p className="text-muted-foreground">{minutesText(left) || "Under a minute"}{started && " left"}</p>}
        </div>
        {r.chapters.length > 0 && (
          <Button variant="outline" disabled={saving} onClick={() => setSelecting(!selecting)}>{selecting ? "Cancel" : "Select"}</Button>
        )}
      </div>
      {selecting ? (
        <SelectChapters
          chapters={r.chapters}
          read={r.read}
          busy={saving}
          onDone={async (on, off) => {
            setSaving(true);
            if ((!on.length && !off.length) || (await r.setChapters(on, off))) setSelecting(false);
            setSaving(false);
          }}
        />
      ) : (
        <DayChapters day={day} read={r.read} chapterUrl={url} onToggleChapter={r.toggleChapter} holds />
      )}
      <div className={cn("grid gap-2.5 empty:hidden", selecting && "hidden")}>
        {first !== undefined ? (
          <>
            <ChapterLink url={url(first)} className={bigButton}>{started ? "Keep reading" : "Start reading"}</ChapterLink>
            <BigButton className={quiet} disabled={r.busy} onClick={() => void r.toggle(day)}>Mark all as read</BigButton>
          </>
        ) : r.next?.ch.length ? (
          <ChapterLink url={url(r.next.ch[0])} className={cn(bigButton, quiet)}>Read ahead</ChapterLink>
        ) : null}
      </div>
      {r.behind > 0 && (
        <div className="flex items-center justify-between gap-4 border-t border-border pt-5">
          <span className="whitespace-nowrap">{count(r.behind, "chapter")} behind</span>
          <button type="button" onClick={catchUp} disabled={busy} className={cn(smallButton, quiet)}>Catch up</button>
        </div>
      )}
    </div>
  );
}

const statusOf = (r: R, entries: LogEntry[]) =>
  r.plan && !r.waiting && !r.over ? paceFor({ plan: r.plan, entries, start: null, end: null, dailyGoal: 0, today: toIso(r.today!) }) : null;

function Status({ r, entries }: { r: R; entries: LogEntry[] }) {
  const pace = useMemo(() => statusOf(r, entries), [r, entries]);
  if (!pace || !r.plan) return null;
  const rows: [string, string, string?][] = [
    ["Plan", planTitle(r.plan)],
    ["Finish", shortDate(fromIso(pace.end)!, true)],
    ["Days left", pace.daysLeft.toLocaleString()],
    ["Needed per day", count(pace.neededPerDay, "verse")],
    pace.behind > 0
      ? ["Behind by", count(pace.behind, pace.unit), "text-destructive"]
      : pace.behind < 0
        ? ["Ahead by", count(-pace.behind, pace.unit), "text-success-text"]
        : ["Status", "On track", "text-success-text"],
  ];
  return (
    <>
      <Title>Plan status</Title>
      <dl className="divide-y divide-border px-5 pb-2">
        {rows.map(([name, value, tone]) => (
          <div key={name} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className={cn("text-right font-medium tabular-nums", tone)}>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

type SocialData = NonNullable<ReturnType<typeof useSocial>["data"]>;

const Groups = ({ groups }: { groups: SocialData["groups"] }) => (
  <>
    <Title>Groups</Title>
    <ul className="divide-y divide-border">
      {groups.map((g) => (
        <Row key={g.id} label={g.name} note={`${g.readToday} of ${g.members} read today`} lead={<Ring percent={(g.readToday / Math.max(1, g.members)) * 100} size={44} />} href={`/groups/${g.id}`} />
      ))}
    </ul>
  </>
);

/** Enough to see how friends are doing without leaving. */
const MOST = 4;
function Friends({ friends }: { friends: SocialData["friends"] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <Title>Friends</Title>
      <ul className="divide-y divide-border">
        {byToday(friends).slice(0, MOST).map((p) => <PersonRow key={p.id} person={p} onOpen={() => setOpen(p.id)} />)}
        {friends.length > MOST && <Row label="All friends" href="/groups" />}
      </ul>
      <PersonSheet person={friends.find((p) => p.id === open) ?? null} link="friend" you={false} onClose={() => setOpen(null)} />
    </>
  );
}

function Logged({ today, entries }: { today: number; entries: LogEntry[] }) {
  const [open, setOpen] = useState(false);
  const date = toIso(today);
  return (
    <>
      <Title>Logged today</Title>
      <ul className="divide-y divide-border">
        {entries.filter((e) => e.date === date).sort((a, b) => a.start_verse_id - b.start_verse_id).map((e) => (
          <Row key={e.id} label={Bible.displayVerseRange(e.start_verse_id, e.end_verse_id)} onClick={() => setOpen(true)} />
        ))}
      </ul>
      {open && <DaySheet at={today} today={today} entries={entries} onClose={() => setOpen(false)} />}
    </>
  );
}

const suggestion = (entries: LogEntry[], from: string | null) => {
  const since = entries.filter((e) => !from || e.date >= from).sort((a, b) => b.date.localeCompare(a.date));
  return getPickUpWhereYouLeftOff(since, rangesOf(since));
};

function Suggested({ entries, from, today }: { entries: LogEntry[]; from: string | null; today: number }) {
  const url = useChapterUrl();
  const create = useCreateLogEntry();
  const next = useMemo(() => suggestion(entries, from), [entries, from]);
  if (!next) return null;
  const at = Bible.parseVerseId(next.startVerseId);
  const log = () =>
    create.mutate(
      { date: toIso(today), start_verse_id: next.startVerseId, end_verse_id: next.endVerseId },
      { onSuccess: () => toast.success(`${next.description} logged`), onError: (e) => toast.error(e.message) }
    );
  return (
    <>
      <Title>Suggested reading</Title>
      <div className="flex items-center gap-2.5 px-5 pt-2 pb-5">
        <span className="min-w-0 flex-1 break-words">{next.description}</span>
        <button type="button" onClick={log} disabled={create.isPending} className={cn(smallButton, quiet)}>Log</button>
        <ChapterLink url={url(CHAPTERS.findIndex((c) => c.b === at.book - 1 && c.c === at.chapter))} className={cn(smallButton, "inline-flex items-center bg-primary text-primary-foreground")}>Read</ChapterLink>
      </div>
    </>
  );
}
