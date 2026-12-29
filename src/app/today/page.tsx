"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChapterLink } from "@/components/simple/chapter-link";
import { Book } from "@/components/simple/icons";
import { LogReading } from "@/components/simple/log-form";
import { nightButton } from "@/components/simple/night";
import { TabbedSurface } from "@/components/simple/tabbed-surface";
import { CheckCircle, List, Row, Shortcuts, Surface } from "@/components/simple/ui";
import { Week } from "@/components/simple/week";
import { useChapterUrl } from "@/hooks/use-chapter-url";
import { useReading } from "@/hooks/use-reading";
import { useSaveReadingPlan } from "@/hooks/use-reading-plan";
import { useJoinChallenge, useSocial } from "@/hooks/use-social";
import { useUserSettings } from "@/hooks/use-user-settings";
import {
  CHAPTERS,
  MONTHS,
  WEEKDAYS,
  count,
  dateOf,
  dayRuns,
  dayText,
  minutesText,
  rebalance,
  runText,
  shortDate,
  type PlanDay,
} from "@/lib/plan/plan";
import { keptInvite } from "@/lib/social/invite";
import { cn } from "@/lib/utils";

const longDate = (n: number) => {
  const d = dateOf(n);
  return `${WEEKDAYS[d.w]}, ${MONTHS[d.m]} ${d.d}`;
};

/** Home: what to read now, and one button. */
export default function TodayPage() {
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
          <div className="h-96 animate-pulse rounded-[20px] bg-skeleton" />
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

/** The name, and the date centered over the card's open edge. A longer name
 *  runs on above the tab. */
function Greeting({ today }: { today: number | null }) {
  const { data: social, isPending } = useSocial();
  const name = social?.profile.name?.split(/\s+/)[0];
  return (
    <div className="flex flex-col">
      <h1 className="mb-2.5 min-h-9 w-max max-w-[calc(100vw-3rem)] min-w-full pl-1.5 text-3xl font-bold tracking-tight break-words lg:max-w-xl">{isPending ? "" : name ? `Hey ${name}!` : "Hey!"}</h1>
      <div className="flex h-11 items-center justify-center text-[0.875rem] whitespace-nowrap text-muted-foreground lg:justify-start lg:pl-1.5">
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

/** The book, what to read, and the way in, with the week under it. */
function Hero({ r, over, title, children }: { r: R; over?: string; title: string; children: React.ReactNode }) {
  const long = title.length > 28;
  const today = r.today!;
  return (
    <>
      <TabbedSurface beside={<Greeting today={today} />} tab={<LogReading today={today} />} className="rounded-[20px] p-6 text-white">
        <div className="flex items-center justify-between gap-5">
          <div className="min-w-0">
            {over && <p className="mb-1 text-white/75">{over}</p>}
            {/* A long day's reading is smaller, so no name is cut in two. */}
            <h2 className={cn("font-bold tracking-tight break-words", long ? "text-xl leading-snug" : "text-[1.75rem] leading-[1.12] text-balance")}>{title.split(", ").map((part, i, all) => (
                // Each reading stays on one line when it fits.
                <span key={i}>
                  <span className={long ? "inline-block" : undefined}>{part}{i < all.length - 1 && ","}</span>{" "}
                </span>
              ))}</h2>
          </div>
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
  const save = useSaveReadingPlan();
  const first = r.chapters.find((x) => !r.read.has(x));
  const started = r.chapters.some((x) => r.read.has(x));
  const left = r.chapters.filter((x) => !r.read.has(x)).reduce((n, x) => n + CHAPTERS[x].w, 0);
  const title = dayRuns(day).map(runText).join(", ") || "Catch-up day";
  const minutes = minutesText(left) || "Under a minute";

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
      <Hero
        r={r}
        over={first === undefined ? (r.done ? title : undefined) : `${day.d === r.today ? "" : `${longDate(day.d)} · `}${minutes}${started ? " left" : ""}`}
        title={r.done && first === undefined ? "All done for today" : title}
      >
        {first !== undefined ? (
          <ChapterLink url={url(first)} className={nightButton}>
            {started ? "Keep reading" : "Start reading"}
          </ChapterLink>
        ) : (
          r.next?.ch.length ? (
            <ChapterLink url={url(r.next.ch[0])} className={`${nightButton} bg-white/14 text-white hover:bg-white/20 active:bg-white/25`}>
              Read ahead
            </ChapterLink>
          ) : null
        )}
      </Hero>

      {r.chapters.length > 0 && (
        <Surface className="overflow-hidden">
          <ul className="divide-y divide-border">
            {r.chapters.map((x) => {
              const name = runText({ a: x, z: x });
              const on = r.read.has(x);
              return (
                <li key={x}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`${name} read`}
                    onClick={() => r.toggleChapter(x)}
                    className="flex min-h-16 w-full items-center gap-4 px-5 text-left outline-none focus-visible:bg-muted active:bg-muted"
                  >
                    <CheckCircle on={on} />
                    <span className="min-w-0 flex-1 text-lg font-medium">{name}</span>
                    <span className={cn("shrink-0 text-sm text-muted-foreground", name.length > 12 ? "max-[430px]:hidden" : "max-[360px]:hidden")}>{on ? "Read" : "Tap when read"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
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
                disabled={save.isPending}
                className="h-11 shrink-0 whitespace-nowrap rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:opacity-80 disabled:opacity-50"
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
  const url = useChapterUrl();
  const last = Math.max(-1, ...r.read);
  const at = CHAPTERS.findIndex((_, x) => x > last && !r.read.has(x));
  const next = at < 0 ? CHAPTERS.findIndex((_, x) => !r.read.has(x)) : at;
  return (
    <>
      <Hero
        r={r}
        over={r.waiting && r.day ? dayText(r.day) : undefined}
        title={r.waiting ? `Your plan starts ${shortDate(r.plan!.start)}` : r.over ? "You finished your plan dates" : "What would you like to read?"}
      >
        {r.waiting && next >= 0 ? (
          <ChapterLink url={url(next)} className={nightButton}>Read {runText({ a: next, z: next })}</ChapterLink>
        ) : (
          <Link href="/plan" className={nightButton}>{r.waiting ? "See your plan" : "Choose a plan"}</Link>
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
