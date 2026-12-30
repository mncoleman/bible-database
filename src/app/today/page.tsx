"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Book } from "@/components/simple/book";
import { ChapterLink } from "@/components/simple/chapter-link";
import { bigButton } from "@/components/simple/classes";
import { TeoHome } from "@/components/teo/home";
import { Greeting, longDate } from "@/components/simple/greeting";
import { ChapterChecklist } from "@/components/simple/chapter-checklist";
import { LogReading } from "@/components/simple/log-form";
import { ReadingSource } from "@/components/simple/reading-source";
import { TabbedSurface } from "@/components/simple/tabbed-surface";
import { BigButton, List, Row, Shortcuts, Surface } from "@/components/simple/ui";
import { Week } from "@/components/simple/week";
import { useChapterUrl } from "@/hooks/use-chapter-url";
import { useReading } from "@/hooks/use-reading";
import { usePlanSchedule } from "@/hooks/use-reading-plan";
import { useCatchUp } from "@/hooks/use-catch-up";
import { useTeo } from "@/hooks/use-teo";
import { useJoinChallenge, useSocial } from "@/hooks/use-social";
import { useUserSettings } from "@/hooks/use-user-settings";
import {
  CHAPTERS,
  count,
  dayRuns,
  dayText,
  minutesText,
  runText,
  shortDate,
  type PlanDay,
} from "@/lib/plan/plan";
import { keptInvite } from "@/lib/social/invite";
import { cn } from "@/lib/utils";

export default function TodayPage() {
  return useTeo() ? <TeoHome /> : <SimpleHome />;
}

/** Home: what to read now, and one button. */
function SimpleHome() {
  const r = useReading();
  const { data: social } = useSocial();
  const { data: settings } = useUserSettings();
  const router = useRouter();
  const { join, busy: joining } = useJoinChallenge();
  // Nothing read, no plan, and never been through the start.
  const isNew = !r.loading && settings !== undefined && !settings?.guide_done && !r.plan && !r.read.size;
  useEffect(() => {
    // An invite they opened comes first.
    if (isNew && !keptInvite()) router.replace("/start");
  }, [isNew, router]);
  return (
    <div className="mx-auto mt-3 w-full max-w-xl space-y-6 lg:mt-4">
      {r.loading || isNew || r.today === null ? (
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
      {social?.challenge && !isNew && (
        <List>
          <Row label={`Join ${social.challenge.name}`} note="See how everyone's reading is going" disabled={joining} onClick={() => (social.profile.name ? join(social.challenge!.name) : router.push("/groups?join=challenge"))} />
        </List>
      )}
      <Shortcuts
        items={[
          { href: "/plan", label: "My plan", icon: "plan" },
          { href: "/settings#notifications", label: "Reminders", icon: "bell" },
          { href: "/groups#invite", label: "Invite", icon: "invite" },
        ]}
      />
    </div>
  );
}

type R = ReturnType<typeof useReading>;

/** What to read, and the way in, with the last seven days under it. */
function Hero({ r, over, source, title, children }: { r: R; over?: string; /** Shows the translation, and a way to change it. */ source?: boolean; title: string; children: React.ReactNode }) {
  const long = title.length > 28;
  const today = r.today!;
  return (
    <>
    <TabbedSurface night beside={<Greeting today={today} />} tab={<LogReading today={today} />} className="p-6">
      {(over || source) && (
        <div className="mb-1 flex items-center justify-between gap-4">
          <p className="min-w-0 text-muted-foreground">{over}</p>
          {source && <ReadingSource />}
        </div>
      )}
      <div className="flex items-center justify-between gap-5">
      {/* A long day's reading is smaller, so no name is cut in two. */}
      <h2 className={cn("min-w-0 font-bold tracking-tight break-words", long ? "text-xl leading-snug" : "text-[1.75rem] leading-[1.12] text-balance")}>{title.split(", ").map((part, i, all) => (
          // Each reading stays on one line when it fits.
          <span key={i}>
            <span className={long ? "inline-block" : undefined}>{part}{i < all.length - 1 && ","}</span>{" "}
          </span>
        ))}</h2>
        <Book className={cn("-mr-1", long ? "h-18 w-18 max-[359px]:hidden" : "h-22 w-22")} />
      </div>
      <div className="mt-6">{children}</div>
    </TabbedSurface>
    <Week r={r} today={today} />
    </>
  );
}

function Reading({ r, day }: { r: R; day: PlanDay }) {
  const url = useChapterUrl();
  const { catchUp, busy } = useCatchUp(r);
  const first = r.chapters.find((x) => !r.read.has(x));
  const started = r.chapters.some((x) => r.read.has(x));
  const left = r.chapters.filter((x) => !r.read.has(x)).reduce((n, x) => n + CHAPTERS[x].w, 0);
  const title = dayRuns(day).map(runText).join(", ") || "Catch-up day";
  const minutes = minutesText(left) || "Under a minute";

  return (
    <>
      <Hero
        r={r}
        source
        over={first === undefined ? (r.done ? title : undefined) : `${day.d === r.today ? "" : `${longDate(day.d)} · `}${minutes}${started ? " left" : ""}`}
        title={r.done && first === undefined ? "All done for today" : title}
      >
        {first !== undefined ? (
          <div className="grid gap-2.5">
            <ChapterLink url={url(first)} className={bigButton}>
              {started ? "Keep reading" : "Start reading"}
            </ChapterLink>
            <BigButton className="border border-border bg-(--glass-bg) text-foreground" disabled={r.busy} onClick={() => void r.toggle(day)}>
              Mark all as read
            </BigButton>
          </div>
        ) : (
          r.next?.ch.length ? (
            <ChapterLink url={url(r.next.ch[0])} className={`${bigButton} border border-border bg-(--glass-bg) text-foreground`}>
              Read ahead
            </ChapterLink>
          ) : null
        )}
      </Hero>

      {r.chapters.length > 0 && (
        <Surface className="overflow-hidden">
          <ChapterChecklist r={r} />
        </Surface>
      )}

      {r.behind > 0 && (
        <List>
          <Row
            label={<span className="whitespace-nowrap">{count(r.behind, "chapter")} behind</span>}
            trail={
              <button
                type="button"
                onClick={catchUp}
                disabled={busy}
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
        r={r}
        source={r.waiting}
        over={r.waiting && r.day ? dayText(r.day) : undefined}
        title={r.waiting ? `Your plan starts ${shortDate(r.plan!.start)}` : r.over && queue[0] ? `Your next plan starts ${shortDate(queue[0].start)}` : r.over ? "You finished your plan dates" : "What would you like to read?"}
      >
        {r.waiting && next >= 0 ? (
          <ChapterLink url={url(next)} className={bigButton}>Read {runText({ a: next, z: next })}</ChapterLink>
        ) : (
          <Link href="/plan" className={bigButton}>{r.waiting || (r.over && queue[0]) ? "See your plan" : "Choose a plan"}</Link>
        )}
      </Hero>
      {!r.waiting && next >= 0 && (
        <List>
          <Row label={`Just read ${runText({ a: next, z: next })}`} href={url(next)} external={!url(next).startsWith("/")} />
        </List>
      )}
    </>
  );
}
