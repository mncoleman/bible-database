"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Send } from "lucide-react";
import { toast } from "sonner";
import { ChapterLink } from "@/components/simple/chapter-link";
import { Book } from "@/components/simple/icons";
import { Night, nightButton } from "@/components/simple/night";
import { bigButton } from "@/components/simple/classes";
import { BigButton, List, Loading, Row } from "@/components/simple/ui";
import { NameForm } from "@/components/social/name-form";
import { TelegramButton } from "@/components/telegram-button";
import { useChapterUrl } from "@/hooks/use-chapter-url";
import { useReading } from "@/hooks/use-reading";
import { useSaveReadingPlan } from "@/hooks/use-reading-plan";
import { useSocial } from "@/hooks/use-social";
import { useTelegramIdentity } from "@/hooks/use-telegram-identity";
import { useUserSettings } from "@/hooks/use-user-settings";
import { api } from "@/lib/api";
import { dayText, minutesText, shortDate } from "@/lib/plan/plan";
import { groupRound, paces, startToday, type Pace } from "@/lib/plan/start";
import type { UserSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

type Step = "name" | "pace" | "when" | "remind" | "ready";
const PART: Record<Step, number> = { name: 1, pace: 2, when: 2, remind: 3, ready: 4 };

const TIMES = [
  { time: "07:00", label: "Morning", value: "7:00 AM" },
  { time: "12:00", label: "Midday", value: "12:00 PM" },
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
  const [pace, setPace] = useState<Pace | null>(null);
  const [busy, setBusy] = useState(false);
  const [bot, setBot] = useState<string | null>(null);

  const loaded = !r.loading && r.today !== null && !!social && settings !== undefined && telegram !== undefined;
  const finished = loaded && chosen === null && !!settings?.guide_done;
  useEffect(() => {
    if (finished) router.replace("/today");
  }, [finished, router]);

  if (!loaded || finished) return <Screen step="name"><Loading /></Screen>;
  const today = r.today!;
  const step: Step = chosen ?? (!social.profile.name ? "name" : !r.plan ? "pace" : "remind");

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

  const follow = (p: Pace, group: boolean) =>
    attempt(async () => {
      await save.mutateAsync({ config: group ? groupRound(p, today)! : startToday(p, today), setGoal: true });
      setStep("remind");
    });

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
        <NameForm profile={social.profile} submit="Continue" onSaved={() => setStep(r.plan ? "remind" : "pace")} />
      </Screen>
    );
  }

  if (step === "pace") {
    return (
      <Screen step={step} title="How long do you want to read each day?" note="You can change this any time." onBack={() => setStep("name")}>
        <List>
          {paces().map((p) => (
            <Row
              key={p.plan.id}
              label={<span className="text-lg font-semibold">{p.time}</span>}
              note={`Whole Bible in ${p.length}`}
              disabled={busy}
              onClick={() => {
                setPace(p);
                const round = groupRound(p, today);
                if (round && round.start !== today) setStep("when");
                else void follow(p, !!round);
              }}
            />
          ))}
        </List>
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
      </Screen>
    );
  }

  if (step === "when" && pace) {
    const start = groupRound(pace, today)!.start;
    return (
      <Screen step={step} title="When do you want to start?" onBack={() => setStep("pace")}>
        <List>
          <Row label={<span className="text-lg font-semibold">Today</span>} note="At your own pace" disabled={busy} onClick={() => follow(pace, false)} />
          <Row
            label={<span className="text-lg font-semibold">With the group</span>}
            note={`Everyone ${start > today ? "starts" : "started"} ${shortDate(start)}`}
            disabled={busy}
            onClick={() => follow(pace, true)}
          />
        </List>
      </Screen>
    );
  }

  if (step === "remind") {
    return (
      <Screen
        step={step}
        title="Want a daily reminder?"
        note={bot ? "One last tap: press Start in Telegram so Bible Bot can message you." : telegram ? "Your reading arrives as a Telegram message." : "Your reading can arrive each day as a Telegram message."}
        onBack={() => setStep("pace")}
      >
        {bot ? (
          <a href={bot} target="_blank" rel="noopener noreferrer" className={bigButton} onClick={() => void ready()}>
            <Send aria-hidden className="h-4 w-4" /> Open Telegram
          </a>
        ) : telegram ? (
          <List>
            {TIMES.map((t) => (
              <Row key={t.time} label={<span className="text-lg font-semibold">{t.label}</span>} value={t.value} disabled={busy} onClick={() => remind(t.time)} />
            ))}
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

function Ready({ r, name }: { r: ReturnType<typeof useReading>; name?: string }) {
  const router = useRouter();
  const url = useChapterUrl();
  const first = r.chapters.find((x) => !r.read.has(x));
  return (
    <Screen step="ready" title={name ? `You're ready, ${name}!` : "You're ready!"}>
      <Night className="p-6">
        <div className="flex items-center justify-between gap-5">
          <div className="min-w-0">
            <p className="mb-1 text-white/75">{r.waiting ? `Starts ${shortDate(r.plan!.start)}` : r.day ? `Today · ${minutesText(r.day.words) || "under a minute"}` : "Today"}</p>
            <h2 className="text-[1.75rem] leading-[1.12] font-bold tracking-tight text-balance break-words">{(r.day && dayText(r.day)) || "Your reading"}</h2>
          </div>
          <Book className="-mr-1 h-22 w-22" />
        </div>
        <div className="mt-6">
          {first !== undefined ? (
            <ChapterLink url={url(first)} className={nightButton}>Start reading</ChapterLink>
          ) : (
            <button type="button" className={nightButton} onClick={() => router.push("/today")}>Go to Today</button>
          )}
        </div>
      </Night>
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
          <button type="button" aria-label="Back" onClick={onBack} className="-ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-muted">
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
