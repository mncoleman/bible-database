"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { LogEntryForm } from "@/components/forms/log-entry-form";
import { ChapterLink } from "@/components/simple/chapter-link";
import { ReadingSource } from "@/components/simple/reading-source";
import { TabbedSurface } from "@/components/simple/tabbed-surface";
import { DayChapters } from "@/components/plan/day-card";
import { AnimatedBibleLogo } from "@/components/bible/animated-bible-logo";
import { BigButton, List, Row, Shortcuts, Surface, bigButton } from "@/components/simple/ui";
import { useChapterUrl } from "@/hooks/use-chapter-url";
import { useReading } from "@/hooks/use-reading";
import { usePlanSchedule, useSaveReadingPlan } from "@/hooks/use-reading-plan";
import { useCreateLogEntry } from "@/hooks/use-log-entries";
import { useJoinChallenge, useSocial } from "@/hooks/use-social";
import type { Social } from "@/lib/social/types";
import {
  CHAPTERS,
  MONTHS,
  WEEKDAYS,
  count,
  dateOf,
  dayText,
  minutesText,
  rebalance,
  runText,
  shortDate,
  toIso,
  type PlanDay,
} from "@/lib/plan/plan";

const longDate = (n: number) => {
  const d = dateOf(n);
  return `${WEEKDAYS[d.w]}, ${MONTHS[d.m]} ${d.d}`;
};

/** The name, and the date centered over the card's open edge. A longer name runs on
 *  above the tab. */
function Greeting({ today }: { today: number | null }) {
  const { data: social, isPending } = useSocial();
  const name = social?.profile.name?.split(/\s+/)[0];
  return (
    <div className="flex flex-col">
      <h1 className="min-h-9 w-max max-w-[calc(100vw-3rem)] min-w-full pl-1.5 text-3xl font-bold tracking-tight break-words lg:max-w-xl">{isPending ? "" : name ? `Hey ${name}!` : "Hey!"}</h1>
      <div className="flex h-11 items-center justify-center lg:justify-start lg:pl-1.5 text-[0.875rem] whitespace-nowrap text-muted-foreground">
        {today !== null && (
          <p>
            <span className="max-[359px]:hidden">{longDate(today)}</span>
            <span className="min-[360px]:hidden">{WEEKDAYS[dateOf(today).w].slice(0, 3)}, {shortDate(today)}</span>
          </p>
        )}
      </div>
    </div>
  );
}

/** Home: what to read now, and one button. */
export default function TodayPage() {
  const r = useReading();
  const { data: social } = useSocial();
  return (
    <div className="mx-auto mt-3 w-full max-w-xl space-y-6 lg:mt-4">
      {r.loading || r.today === null ? (
        <div role="status" aria-label="Loading">
          {/* As wide as the edge will be, so nothing moves. */}
          <div className="pr-[calc(8.52rem+15px)]">
            <Greeting today={r.today} />
          </div>
          <div className="h-96 animate-pulse rounded-xl bg-skeleton" />
        </div>
      ) : !r.plan || r.over || r.waiting || !r.day ? (
        <NoPlan r={r} />
      ) : (
        <Reading r={r} day={r.day} />
      )}
      {social?.challenge && <JoinGroup social={social} />}
      <Shortcuts
        items={[
          { href: "/plan", label: "My plan", icon: "plan" },
          { href: "/settings#notifications", label: "Reminders", icon: "bell" },
          { href: "/groups#add", label: "Invite", icon: "invite" },
        ]}
      />
    </div>
  );
}

type R = ReturnType<typeof useReading>;

function JoinGroup({ social }: { social: Social }) {
  const { join, busy } = useJoinChallenge();
  const router = useRouter();
  const name = social.challenge!.name;
  return (
    <Surface className="space-y-4 p-6">
      <h2 className="text-lg font-semibold">{name}</h2>
      <BigButton disabled={busy} onClick={() => (social.profile.name ? void join(name) : router.push("/groups?join=challenge"))}>
        Finish joining the group
      </BigButton>
    </Surface>
  );
}

/** Logs anything, in the plan or not, down to a few verses. */
function LogReading({ today }: { today: number | null }) {
  const [open, setOpen] = useState(false);
  const create = useCreateLogEntry();
  if (today === null) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-11 items-center gap-1.5 rounded-xl pr-5 pl-4 text-sm font-semibold whitespace-nowrap text-primary outline-none transition-opacity hover:opacity-75 active:opacity-60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Plus aria-hidden className="h-4 w-4" /> Log reading
      </button>
      <LogEntryForm
        key={String(open)}
        open={open}
        onOpenChange={setOpen}
        initialValues={{ date: toIso(today), start_verse_id: 0, end_verse_id: 0 }}
        onSubmit={(entry) => {
          create.mutate(entry, { onSuccess: () => toast.success("Reading logged"), onError: (e) => toast.error(e.message) });
          setOpen(false);
        }}
      />
    </>
  );
}

const quiet = "border border-border bg-(--glass-bg) text-foreground";

/** The book, what to read, and the way in. */
function Hero({ today, over, title, children }: { today: number | null; over?: string; title: string; children: React.ReactNode }) {
  return (
    <TabbedSurface beside={<Greeting today={today} />} tab={<LogReading today={today} />} className="p-6">
      <div className="flex items-center justify-between gap-5">
        <div className="min-w-0">
          {over && <p className="mb-1 text-muted-foreground">{over}</p>}
          <h2 className="text-[1.75rem] leading-[1.12] font-bold tracking-tight text-balance break-words">{title}</h2>
        </div>
        <AnimatedBibleLogo className="-mr-2 h-24 w-24 shrink-0" />
      </div>
      <div className="mt-6">{children}</div>
    </TabbedSurface>
  );
}

function Reading({ r, day }: { r: R; day: PlanDay }) {
  const url = useChapterUrl();
  const save = useSaveReadingPlan();
  const first = r.chapters.find((x) => !r.read.has(x));
  const started = r.chapters.some((x) => r.read.has(x));
  const left = r.chapters.filter((x) => !r.read.has(x)).reduce((n, x) => n + CHAPTERS[x].w, 0);
  const minutes = minutesText(left) || "Under a minute";
  const finished = first === undefined && r.chapters.length > 0;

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

  return (
    <>
      <TabbedSurface beside={<Greeting today={r.today} />} tab={<LogReading today={r.today} />} className="space-y-5 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight">
              {finished ? "All done for today" : day.d === r.today ? "Today's reading" : longDate(day.d)}
            </h2>
            {!finished && r.chapters.length > 0 && (
              <p className="text-muted-foreground">
                About {minutes}
                {started && " left"}
              </p>
            )}
            {r.chapters.length > 0 && (
              <p className="mt-1 text-sm text-muted-foreground">Hold or swipe boxes to check off. Click to open.</p>
            )}
          </div>
          <ReadingSource name />
        </div>
        <DayChapters day={day} read={r.read} chapterUrl={url} onToggleChapter={r.toggleChapter} />
        <div className="grid gap-2.5">
          {first !== undefined ? (
            <>
              <ChapterLink url={url(first)} className={bigButton}>
                {started ? "Keep reading" : "Start reading"}
              </ChapterLink>
              <BigButton className={quiet} disabled={r.busy} onClick={() => void r.toggle(day)}>
                Mark all as read
              </BigButton>
            </>
          ) : r.next?.ch.length ? (
            <ChapterLink url={url(r.next.ch[0])} className={`${bigButton} ${quiet}`}>
              Read ahead
            </ChapterLink>
          ) : null}
        </div>
      </TabbedSurface>

      {r.behind > 0 && (
        <List>
          <Row
            label={<span className="whitespace-nowrap">{count(r.behind, "chapter")} behind</span>}
            trail={
              <button
                type="button"
                onClick={catchUp}
                disabled={save.isPending}
                className="h-11 shrink-0 whitespace-nowrap rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:opacity-80 disabled:opacity-50"
              >
                Catch me up
              </button>
            }
          />
        </List>
      )}
    </>
  );
}

/** Without a plan running: a way to one, and where they were. */
function NoPlan({ r }: { r: R }) {
  const { queue } = usePlanSchedule();
  const url = useChapterUrl();
  const last = Math.max(-1, ...r.read);
  const at = CHAPTERS.findIndex((_, x) => x > last && !r.read.has(x));
  const next = at < 0 ? CHAPTERS.findIndex((_, x) => !r.read.has(x)) : at;
  return (
    <>
      <Hero
        today={r.today}
        over={r.waiting && r.day ? dayText(r.day) : undefined}
        title={r.waiting ? `Your plan starts ${shortDate(r.plan!.start)}` : r.over && queue[0] ? `Your next plan starts ${shortDate(queue[0].start)}` : r.over ? "You finished your plan dates" : "What would you like to read?"}
      >
        {(r.waiting || queue[0]) && next >= 0 ? (
          <ChapterLink url={url(next)} className={bigButton}>Read {runText({ a: next, z: next })}</ChapterLink>
        ) : (
          <Link href="/plan" className={bigButton}>Choose a plan</Link>
        )}
      </Hero>
      {!r.waiting && !queue[0] && next >= 0 && (
        <List>
          <Row label={`Just read ${runText({ a: next, z: next })}`} href={url(next)} external={!url(next).startsWith("/")} />
        </List>
      )}
    </>
  );
}
