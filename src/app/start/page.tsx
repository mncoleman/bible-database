"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Send } from "lucide-react";
import { toast } from "sonner";
import { ChapterLink } from "@/components/simple/chapter-link";
import { AnimatedBibleLogo } from "@/components/bible/animated-bible-logo";
import { bigButton } from "@/components/simple/classes";
import { BigButton, Choice, List, Loading, Row, Segmented, Surface } from "@/components/simple/ui";
import { NameForm } from "@/components/social/name-form";
import { DateInput } from "@/components/date-input";
import { ORDER_NAMES } from "@/components/plan/simple-plan";
import { Input } from "@/components/ui/input";
import { TelegramButton } from "@/components/telegram-button";
import { useChapterUrl } from "@/hooks/use-chapter-url";
import { useReading } from "@/hooks/use-reading";
import { useSaveReadingPlan } from "@/hooks/use-reading-plan";
import { useSocial, useSocialAction } from "@/hooks/use-social";
import { useTelegramIdentity } from "@/hooks/use-telegram-identity";
import { useUserSettings } from "@/hooks/use-user-settings";
import { api } from "@/lib/api";
import { ALL_BOOKS, MAX_PLAN_DAYS, NEW_TESTAMENT, OLD_TESTAMENT, WEEKDAYS, dayText, defaultConfig, fromIso, minutesText, shortDate, toIso, type Order, type PlanConfig } from "@/lib/plan/plan";
import { minutesADay, paces, startToday, withGroup, type Pace } from "@/lib/plan/start";
import type { UserSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

type Step = "name" | "who" | "group" | "how" | "preset" | "create" | "time" | "remind" | "ready";
const PART: Record<Step, number> = { name: 1, who: 2, group: 2, how: 2, preset: 2, create: 2, time: 2, remind: 3, ready: 4 };

const TIMES = [
  { time: "07:00", label: "Morning", value: "7:00 AM" },
  { time: "13:00", label: "Afternoon", value: "1:00 PM" },
  { time: "20:00", label: "Evening", value: "8:00 PM" },
];

/** The first few minutes: a name, a pace, a reminder, then reading. One
 *  question to a screen. Whatever is already answered is passed over, so
 *  leaving for Telegram and coming back carries on from the same place. */
export default function StartPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const r = useReading();
  const { data: social } = useSocial();
  const { data: settings } = useUserSettings();
  const { data: telegram } = useTelegramIdentity();
  const save = useSaveReadingPlan();
  const [chosen, setStep] = useState<Step | null>(null);
  const [ownTime, setOwnTime] = useState<string | null>(null);
  const { run } = useSocialAction();
  const [busy, setBusy] = useState(false);
  const [bot, setBot] = useState<string | null>(null);

  const loaded = !r.loading && r.today !== null && !!social && settings !== undefined && telegram !== undefined;
  const finished = loaded && chosen === null && !!settings?.guide_done;
  useEffect(() => {
    if (finished) router.replace("/today");
  }, [finished, router]);

  if (!loaded || finished) return <Screen step="name"><Loading /></Screen>;
  const today = r.today!;
  const step: Step = chosen ?? (!social.profile.name ? "name" : !r.plan ? "who" : "remind");

  /** Notes that the start is done, so Today never sends them back here. */
  const finish = async () => {
    const row = await api<UserSettings>("/api/settings", { method: "PUT", body: JSON.stringify({ guide_done: true }) });
    qc.setQueryData(["user-settings"], row);
  };
  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const follow = (config: PlanConfig) =>
    attempt(async () => {
      await save.mutateAsync({ config, setGoal: true });
      setStep("remind");
    });

  /** The group's plan and dates, and the group itself. */
  const joinGroup = (p: Pace) =>
    attempt(async () => {
      await save.mutateAsync({ config: withGroup(p, today), setGoal: true });
      // Says so itself if it fails. The plan is theirs either way.
      if (social.challenge) await run("join-challenge");
      setStep("remind");
    });

  const later = (
    <Quiet
      disabled={busy}
      onClick={() =>
        attempt(async () => {
          await finish();
          router.replace("/today");
        })
      }
    >
      I&apos;ll choose later
    </Quiet>
  );
  const big = (text: string) => <span className="text-lg font-semibold">{text}</span>;

  const ready = () =>
    attempt(async () => {
      await finish();
      setStep("ready");
    });

  const remind = (time: string) =>
    attempt(async () => {
      const post = (body: object) => api<{ on?: boolean; start?: string }>("/api/telegram-identity", { method: "POST", body: JSON.stringify(body) });
      await post({ reminder: time });
      const { on, start } = await post({ notify: true });
      void qc.invalidateQueries({ queryKey: ["telegram-identity"] });
      if (!on && start) return setBot(start);
      await finish();
      setStep("ready");
    });

  if (step === "name") {
    return (
      <Screen step={step} title="What's your name?" note="Friends and groups you join will see it, and what you read.">
        <NameForm profile={social.profile} submit="Continue" onSaved={() => setStep(r.plan ? "remind" : "who")} />
      </Screen>
    );
  }

  if (step === "who") {
    const group = social.challenge?.name ?? social.groups.find((g) => g.isChallenge)?.name;
    return (
      <Screen step={step} title="How do you want to read?" onBack={() => setStep("name")}>
        <List>
          <Row label={big("On your own")} note="Your own plan and dates" disabled={busy} onClick={() => setStep("how")} />
          <Row
            label={big("With a group")}
            note={group ? `Join ${group}. Members see each other's progress.` : "The same plan and dates as everyone else"}
            disabled={busy}
            onClick={() => setStep("group")}
          />
        </List>
        {later}
      </Screen>
    );
  }

  if (step === "group") {
    return (
      <Screen step={step} title="Which plan do you want to read?" note="You can change it any time." onBack={() => setStep("who")}>
        <List>
          {paces().map((p) => {
            const c = withGroup(p, today);
            return (
              <Row
                key={p.plan.id}
                label={big(p.plan.name)}
                note={`${c.start > today ? `Starts ${shortDate(c.start)}` : `Started ${shortDate(c.start)}`}, about ${p.time} a day`}
                disabled={busy}
                onClick={() => joinGroup(p)}
              />
            );
          })}
        </List>
      </Screen>
    );
  }

  if (step === "how") {
    return (
      <Screen step={step} title="How do you want to choose a plan?" onBack={() => setStep("who")}>
        <List>
          <Row label={big("Pick a ready-made plan")} note="From two months to a year" disabled={busy} onClick={() => setStep("preset")} />
          <Row label={big("Create your own")} note="Your finish date, order, days and books" disabled={busy} onClick={() => setStep("create")} />
          <Row label={big("Go by time")} note="How long you want to read each day" disabled={busy} onClick={() => setStep("time")} />
        </List>
        {later}
      </Screen>
    );
  }

  if (step === "preset" || step === "time") {
    const list = step === "time" ? paces() : paces().reverse();
    return (
      <Screen
        step={step}
        title={step === "time" ? "How long do you want to read each day?" : "Which plan do you want to read?"}
        note="It starts today. You can change it any time."
        onBack={() => setStep("how")}
      >
        <List>
          {list.map((p) => (
            <Row
              key={p.plan.id}
              label={big(step === "time" ? p.time : p.plan.name)}
              note={step === "time" ? `Whole Bible in ${p.length}` : `About ${p.time} a day`}
              disabled={busy}
              onClick={() => follow(startToday(p, today))}
            />
          ))}
        </List>
      </Screen>
    );
  }

  if (step === "create") {
    return (
      <Screen step={step} title="Create your plan" note="It starts today. You can change it any time." onBack={() => setStep("how")}>
        <CreatePlan today={today} busy={busy} onSave={follow} />
      </Screen>
    );
  }

  if (step === "remind") {
    return (
      <Screen
        step={step}
        title={telegram && !bot ? "When do you want your daily reading?" : "Want a daily reminder?"}
        note={bot ? "One last tap: press Start in Telegram so Bible Bot can message you." : telegram ? "Your reading arrives as a Telegram message." : "Your reading can arrive each day as a Telegram message."}
        onBack={() => (bot ? setBot(null) : setStep("who"))}
      >
        {bot ? (
          <a href={bot} target="_blank" rel="noopener noreferrer" className={bigButton} onClick={() => void ready()}>
            <Send aria-hidden className="h-4 w-4" /> Open Telegram
          </a>
        ) : telegram ? (
          <List>
            {TIMES.map((t) => (
              <Row key={t.time} label={big(t.label)} value={t.value} disabled={busy} onClick={() => remind(t.time)} />
            ))}
            <Row label={big("Set your own time")} disabled={busy} onClick={() => setOwnTime(ownTime ?? "06:30")} />
            {ownTime !== null && (
              <li className="flex items-center gap-3 px-5 py-3.5">
                <Input type="time" aria-label="Time" className="h-12 min-w-0 flex-1 text-base" value={ownTime} onChange={(e) => setOwnTime(e.target.value)} />
                <BigButton className="h-12 w-auto px-6" disabled={busy || !ownTime} onClick={() => remind(ownTime)}>Set</BigButton>
              </li>
            )}
          </List>
        ) : (
          <TelegramButton main className={bigButton} href="/api/auth/telegram/start?link=1&next=/start">Connect Telegram</TelegramButton>
        )}
        <Quiet disabled={busy} onClick={ready}>Not now</Quiet>
      </Screen>
    );
  }

  return <Ready r={r} name={social.profile.name?.split(/\s+/)[0]} />;
}

/** A plan from scratch, with the choices that matter on day one. */
function CreatePlan({ today, busy, onSave }: { today: number; busy: boolean; onSave: (c: PlanConfig) => void }) {
  const [end, setEnd] = useState(toIso(today + 364));
  const [order, setOrder] = useState<Order>("bible");
  const [days, setDays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [part, setPart] = useState<"all" | "old" | "new">("all");
  const finish = fromIso(end);
  const valid = finish !== null && finish > today && finish - today < MAX_PLAN_DAYS && days.length > 0;
  const books = part === "all" ? ALL_BOOKS : part === "old" ? OLD_TESTAMENT : NEW_TESTAMENT;
  // The other orders mix both testaments.
  const orders = part === "all" ? (Object.keys(ORDER_NAMES) as Order[]) : (["bible", "chrono"] as Order[]);
  const config: PlanConfig | null = valid
    ? { ...defaultConfig(today), start: today, end: finish, books: [...books], order: orders.includes(order) ? order : "bible", days, rb: null }
    : null;
  return (
    <>
      <section className="space-y-2.5">
        <label htmlFor="finish" className="block text-lg font-semibold tracking-tight">Finish date</label>
        <DateInput id="finish" value={end} min={toIso(today + 1)} onChange={setEnd} />
      </section>
      <section>
        <h2 className="mb-2.5 text-lg font-semibold tracking-tight">Books</h2>
        <Segmented
          label="Books"
          value={part}
          options={[
            { value: "all", label: "Whole Bible" },
            { value: "old", label: "Old" },
            { value: "new", label: "New" },
          ]}
          onChange={setPart}
        />
      </section>
      <section>
        <h2 className="mb-2.5 text-lg font-semibold tracking-tight">Reading days</h2>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((name, w) => {
            const on = days.includes(w);
            return (
              <button
                key={name}
                type="button"
                role="checkbox"
                aria-checked={on}
                aria-label={name}
                onClick={() => setDays(on ? days.filter((x) => x !== w) : [...days, w].sort((a, b) => a - b))}
                className={cn("h-11 rounded-lg border text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-(--glass-bg)")}
              >
                {name.slice(0, 2)}
              </button>
            );
          })}
        </div>
      </section>
      <List title="Order">
        {orders.map((o) => <Choice key={o} on={(config?.order ?? order) === o} label={ORDER_NAMES[o]} onClick={() => setOrder(o)} />)}
      </List>
      <p aria-live="polite" className="text-center text-muted-foreground">
        {config ? `About ${minutesADay(config)} minutes each reading day` : days.length ? "Choose a finish date up to three years out." : "Choose at least one reading day."}
      </p>
      <BigButton disabled={busy || !config} onClick={() => config && onSave(config)}>Start this plan</BigButton>
    </>
  );
}

function Ready({ r, name }: { r: ReturnType<typeof useReading>; name?: string }) {
  const router = useRouter();
  const url = useChapterUrl();
  const first = r.chapters.find((x) => !r.read.has(x));
  return (
    <Screen step="ready" title={name ? `You're ready, ${name}!` : "You're ready!"}>
      <Surface className="p-6">
        <div className="flex items-center justify-between gap-5">
          <div className="min-w-0">
            <p className="mb-1 text-muted-foreground">{r.waiting ? `Starts ${shortDate(r.plan!.start)}` : r.day ? `Today · ${minutesText(r.day.words) || "under a minute"}` : "Today"}</p>
            <h2 className="text-[1.75rem] leading-[1.12] font-bold tracking-tight text-balance break-words">{(r.day && dayText(r.day)) || "Your reading"}</h2>
          </div>
          <AnimatedBibleLogo className="-mr-2 h-22 w-22 shrink-0" />
        </div>
        <div className="mt-6">
          {first !== undefined ? (
            <ChapterLink url={url(first)} className={bigButton}>Start reading</ChapterLink>
          ) : (
            <button type="button" className={bigButton} onClick={() => router.push("/today")}>Go to Today</button>
          )}
        </div>
      </Surface>
      <p className="text-center text-muted-foreground text-balance">
        {first !== undefined ? "Tap Mark as read when you finish a chapter." : "Your reading will be waiting on Today."}
      </p>
      {first !== undefined && <Quiet onClick={() => router.push("/today")}>Go to Today</Quiet>}
    </Screen>
  );
}

const Quiet = (props: React.ComponentProps<"button">) => (
  <BigButton className="bg-transparent font-medium text-muted-foreground hover:text-foreground" {...props} />
);

function Screen({ step, title, note, onBack, children }: { step: Step; title?: string; note?: string; onBack?: () => void; children: React.ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // A new question is read out, and starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [title]);
  const part = PART[step];
  return (
    <div className="mx-auto w-full max-w-md pb-10">
      <div className="flex h-14 items-center gap-3">
        {onBack ? (
          <button type="button" aria-label="Back" onClick={onBack} className="-ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-muted">
            <ChevronLeft className="h-6 w-6" />
          </button>
        ) : (
          <span className="h-11 w-8 shrink-0" />
        )}
        <div role="img" aria-label={part > 3 ? "Done" : `Step ${part} of 3`} className="flex flex-1 gap-1.5">
          {[1, 2, 3].map((n) => <span key={n} className={cn("h-1 flex-1 rounded-full", n <= part ? "bg-primary" : "bg-foreground/12")} />)}
        </div>
        <span className="h-11 w-8 shrink-0" />
      </div>
      {title && (
        <header className="mt-6">
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold tracking-tight text-balance break-words outline-none">{title}</h1>
          {note && <p className="mt-2 text-muted-foreground">{note}</p>}
        </header>
      )}
      <div className="mt-7 space-y-5">{children}</div>
    </div>
  );
}
