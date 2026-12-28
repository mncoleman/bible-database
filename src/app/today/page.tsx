"use client";

import { Fragment, useState, useEffect, useMemo, useRef, useCallback } from "react";
import { parseISO, format } from "date-fns";
import { Plus } from "lucide-react";
import { DashboardEditor } from "@/components/dashboard-editor";
import { FriendsCard, GroupsCard } from "@/components/social/today-cards";
import { dashboardRows, parseDashboard, type CardId } from "@/lib/dashboard";
import { PlanTodayCard } from "@/components/plan/plan-today-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { LogEntryForm } from "@/components/forms/log-entry-form";
import { LogEntryCard } from "@/components/bible/log-entry-card";
import { ReadingSuggestions } from "@/components/bible/reading-suggestions";
import {
  useFilteredLogEntries,
  useLogEntries,
  useLogEntriesByDate,
  useCreateLogEntry,
  useUpdateLogEntry,
  useDeleteLogEntry,
} from "@/hooks/use-log-entries";
import { useDayGoals } from "@/hooks/use-day-goals";
import { useReadingPreferences } from "@/hooks/use-reading-preferences";
import { useSocial } from "@/hooks/use-social";
import { useUserSettings } from "@/hooks/use-user-settings";
import Bible from "@/lib/bible/bible";
import type { LogEntry } from "@/lib/types";
import { useTodayString } from "@/hooks/use-today";
import { useReadingPlan } from "@/hooks/use-reading-plan";
import { paceFor } from "@/lib/plan/pace";
import { count, planTitle } from "@/lib/plan/plan";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { type BibleApp, type BibleVersion } from "@/lib/bible/bible-apps";

const versesText = (n: number) => `${n.toLocaleString()} ${n === 1 ? "verse" : "verses"}`;

const longDate = (iso: string) => format(parseISO(iso), "MMM d, yyyy");

const TONES = {
  good: "text-green-700 dark:text-green-400",
  bad: "text-red-700 dark:text-red-400",
};

function PlanRow({ label, value, tone }: { label: string; value: string; tone?: keyof typeof TONES }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 last:pb-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("text-right font-medium tabular-nums", tone && TONES[tone])}>{value}</dd>
    </div>
  );
}

export default function TodayPage() {
  const today = useTodayString();
  const { data: todayEntries = [], isLoading } = useLogEntriesByDate(today);
  const { data: settings, isPending: settingsPending } = useUserSettings();
  const reading = useReadingPreferences();
  const { isLoading: socialLoading } = useSocial();
  const { data: plan, isPending: planPending } = useReadingPlan();
  const { data: allEntries = [] } = useFilteredLogEntries(settings?.look_back_date);
  const { data: everyEntry } = useLogEntries();
  const createEntry = useCreateLogEntry();
  const updateEntry = useUpdateLogEntry();
  const deleteEntry = useDeleteLogEntry();

  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<LogEntry | null>(null);
  const [prefillValues, setPrefillValues] = useState<{
    date: string;
    start_verse_id: number;
    end_verse_id: number;
  } | undefined>(undefined);

  const goals = useDayGoals();
  const dailyGoal = goals.current(today);
  const todayVerseCount = todayEntries.reduce(
    (sum, entry) =>
      sum + Bible.countRangeVerses(entry.start_verse_id, entry.end_verse_id),
    0
  );
  const dailyProgress = Math.min((todayVerseCount / dailyGoal) * 100, 100);

  const ranges = useMemo(
    () => allEntries.map((e) => ({
      startVerseId: e.start_verse_id,
      endVerseId: e.end_verse_id,
    })),
    [allEntries]
  );
  const totalReadVerses = Bible.countUniqueRangeVerses(ranges);
  const totalVerses = Bible.getTotalVerseCount();
  const overallProgress = (totalReadVerses / totalVerses) * 100;

  const pace = useMemo(
    () =>
      paceFor({
        plan: plan ?? null,
        // A plan has its own start date.
        entries: (plan ? everyEntry : allEntries) ?? [],
        start: settings?.look_back_date ?? null,
        end: settings?.goal_end_date ?? null,
        dailyGoal: goals.usual,
        today,
      }),
    [plan, everyEntry, allEntries, settings?.look_back_date, settings?.goal_end_date, goals.usual, today]
  );

  const [animatedDaily, setAnimatedDaily] = useState(0);
  const [animatedOverall, setAnimatedOverall] = useState(0);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setAnimatedDaily(dailyProgress);
      setAnimatedOverall(overallProgress);
    });
    return () => cancelAnimationFrame(frame);
  }, [dailyProgress, overallProgress]);

  const handleCreate = (entry: {
    date: string;
    start_verse_id: number;
    end_verse_id: number;
  }) => {
    setFormOpen(false);
    createEntry.mutate(entry, {
      onError: (error) => {
        toast.error(error.message);
      },
    });
  };

  const handleUpdate = (entry: {
    date: string;
    start_verse_id: number;
    end_verse_id: number;
  }) => {
    if (!editingEntry) return;
    setEditingEntry(null);
    updateEntry.mutate(
      { id: editingEntry.id, ...entry },
      {
        onError: (error) => {
          toast.error(error.message);
        },
      }
    );
  };

  const handleLogSuggestion = (startVerseId: number, endVerseId: number) => {
    setPrefillValues({
      date: today,
      start_verse_id: startVerseId,
      end_verse_id: endVerseId,
    });
    setFormOpen(true);
  };

  const handleDelete = (id: string) => {
    deleteEntry.mutate(id, {
      onError: (error) => toast.error(error.message),
    });
  };

  const dashboard = parseDashboard(settings?.dashboard);
  const cards: Record<CardId, React.ReactNode> = {
    plan: <PlanTodayCard />,
    goal: (
      <div className="space-y-2">
        <div className="flex flex-wrap justify-between gap-x-1 text-sm *:whitespace-nowrap">
          <span className="text-muted-foreground">Daily Goal</span>
          <span>
            {todayVerseCount} / {dailyGoal} verses ({dailyProgress.toFixed(0)}%)
          </span>
        </div>
        <Progress value={animatedDaily} aria-label="Daily goal" />
      </div>
    ),
    completion: (
      <div className="space-y-2">
        <div className="flex flex-wrap justify-between gap-x-1 text-sm *:whitespace-nowrap">
          <span className="text-muted-foreground">Bible Completion</span>
          <span>
            {totalReadVerses.toLocaleString()} / {totalVerses.toLocaleString()}{" "}
            ({overallProgress.toFixed(1)}%)
          </span>
        </div>
        <Progress value={animatedOverall} aria-label="Bible completion" />
      </div>
    ),
    friends: <FriendsCard />,
    groups: <GroupsCard />,
    readings: (
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Today&apos;s Readings</h2>
        {isLoading ? (
          <p className="text-muted-foreground text-sm">Loading...</p>
        ) : todayEntries.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No readings logged today. Tap &quot;Log Reading&quot; to get started.
          </p>
        ) : todayEntries.length === 1 ? (
          <LogEntryCard
            entry={todayEntries[0]}
            onEdit={(e) => setEditingEntry(e)}
            onDelete={handleDelete}
            bibleApp={reading.app}
            bibleVersion={reading.version}
          />
        ) : (
          <TodayCarousel
            entries={todayEntries}
            onEdit={(e) => setEditingEntry(e)}
            onDelete={handleDelete}
            bibleApp={reading.app}
            bibleVersion={reading.version}
          />
        )}
      </div>
    ),
    suggestions: (
      <ReadingSuggestions
        entries={allEntries}
        bibleApp={reading.app}
        bibleVersion={reading.version}
        onLog={handleLogSuggestion}
      />
    ),
    status: pace && (
      <Card className="gap-2">
        <CardHeader>
          <CardTitle className="text-base">Plan Status</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y text-sm">
            {plan && <PlanRow label="Plan" value={planTitle(plan)} />}
            {pace.start && <PlanRow label="Start" value={longDate(pace.start)} />}
            <PlanRow label="Finish" value={longDate(pace.end)} />
            <PlanRow label="Days left" value={pace.daysLeft.toLocaleString()} />
            {!plan && <PlanRow label="Daily goal" value={versesText(goals.usual)} />}
            <PlanRow label="Needed per day" value={versesText(pace.neededPerDay)} />
            {pace.behind > 0 ? (
              <PlanRow label="Behind by" value={count(pace.behind, pace.unit)} tone="bad" />
            ) : pace.behind < 0 ? (
              <PlanRow label="Ahead by" value={count(-pace.behind, pace.unit)} tone="good" />
            ) : (
              <PlanRow label="Status" value="On track" tone="good" />
            )}
          </dl>
        </CardContent>
      </Card>
    ),
  };

  // Waits for all of these, so nothing shows and then jumps.
  const loading = isLoading || settingsPending || planPending || socialLoading;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Today</h1>
        <div className="flex gap-2">
          {settings && <DashboardEditor dashboard={dashboard} />}
          <Button data-guide="log" onClick={() => setFormOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Log Reading
          </Button>
        </div>
      </div>

      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {!loading &&
        dashboardRows(dashboard).map((row) => (
          // One column when there are no groups to show beside the bars.
          <div key={row[0][0]} className="grid gap-6 empty:hidden lg:has-[>:nth-child(2)]:grid-cols-2">
            {row.map((block) =>
              block[0] === "goal" || block[0] === "completion" ? (
                <Card key={block[0]}>
                  <CardContent className="flex flex-1 flex-col justify-center gap-6">
                    {block.map((id) => (
                      <Fragment key={id}>{cards[id]}</Fragment>
                    ))}
                  </CardContent>
                </Card>
              ) : (
                <Fragment key={block[0]}>{cards[block[0]]}</Fragment>
              )
            )}
          </div>
        ))}

      <LogEntryForm
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setPrefillValues(undefined);
        }}
        onSubmit={handleCreate}
        initialValues={prefillValues}
        hideDate={!!prefillValues}
        isLoading={createEntry.isPending}
      />

      <LogEntryForm
        open={!!editingEntry}
        onOpenChange={(open) => !open && setEditingEntry(null)}
        onSubmit={handleUpdate}
        editing
        initialValues={
          editingEntry
            ? {
                date: editingEntry.date,
                start_verse_id: editingEntry.start_verse_id,
                end_verse_id: editingEntry.end_verse_id,
              }
            : undefined
        }
        hideDate
        isLoading={updateEntry.isPending}
      />
    </div>
  );
}

function TodayCarousel({
  entries,
  onEdit,
  onDelete,
  bibleApp,
  bibleVersion,
}: {
  entries: LogEntry[];
  onEdit: (entry: LogEntry) => void;
  onDelete: (id: string) => void;
  bibleApp: BibleApp;
  bibleVersion: BibleVersion;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el || !el.firstElementChild) return;
    // If scrolled to the bottom (within 2px tolerance), activate the last dot
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
    if (atBottom) {
      setActiveIndex(entries.length - 1);
      return;
    }
    const itemHeight = el.firstElementChild.getBoundingClientRect().height;
    if (itemHeight === 0) return;
    const index = Math.round(el.scrollTop / itemHeight);
    setActiveIndex(Math.min(index, entries.length - 1));
  }, [entries.length]);

  const scrollTo = useCallback((index: number) => {
    const el = scrollRef.current;
    if (!el || !el.firstElementChild) return;
    const itemHeight = el.firstElementChild.getBoundingClientRect().height;
    el.scrollTo({ top: index * itemHeight, behavior: "smooth" });
  }, []);

  // Measure the first card to set the container height
  const [cardHeight, setCardHeight] = useState<number | null>(null);
  const measuredRef = useCallback((node: HTMLDivElement | null) => {
    if (node) {
      const ro = new ResizeObserver((observedEntries) => {
        const h = observedEntries[0]?.borderBoxSize?.[0]?.blockSize
          ?? observedEntries[0]?.contentRect.height;
        if (h && h > 0) setCardHeight(h);
      });
      ro.observe(node);
      return () => ro.disconnect();
    }
  }, []);

  return (
    <div className="flex gap-2 items-center">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto snap-y snap-proximity rounded-xl [&_[data-slot=card]]:rounded-none [&_[data-slot=card]]:border-0 [&>div+div]:border-t [&>div+div]:border-border"
        style={{
          height: cardHeight ? `${cardHeight * 2}px` : "11rem",
          overscrollBehavior: "contain",
          scrollbarWidth: "none",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {entries.map((entry, i) => (
          <div
            key={entry.id}
            ref={i === 0 ? measuredRef : undefined}
            className="snap-start"
          >
            <LogEntryCard
              entry={entry}
              onEdit={onEdit}
              onDelete={onDelete}
              bibleApp={bibleApp}
              bibleVersion={bibleVersion}
            />
          </div>
        ))}
      </div>
      <div className="flex flex-col items-center gap-1.5">
        {entries.map((entry, i) => (
          <button
            key={entry.id}
            onClick={() => scrollTo(i)}
            className={`w-1.5 rounded-full transition-all ${
              i === activeIndex
                ? "h-4 bg-primary"
                : "h-1.5 bg-muted-foreground/30"
            }`}
            aria-label={`Go to reading ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
