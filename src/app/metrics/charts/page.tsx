"use client";

import { useState, useMemo } from "react";
import { addDays, differenceInCalendarDays, format, parseISO, eachDayOfInterval, startOfWeek, subDays } from "date-fns";
import { AreaChart, Area, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from "recharts";
import { List, Loading, Page, Row, Segmented, Surface } from "@/components/simple/ui";
import { ProgressBar } from "@/components/bible/progress-bar";
import { SegmentBar } from "@/components/bible/segment-bar";
import { useLogEntries, useFilteredLogEntries } from "@/hooks/use-log-entries";
import { useDateVerseCounts, useDateChapterCounts } from "@/hooks/use-date-verse-counts";
import { useReadingPreferences } from "@/hooks/use-reading-preferences";
import { useTeo } from "@/hooks/use-teo";
import { useUserSettings } from "@/hooks/use-user-settings";
import { useTodayString } from "@/hooks/use-today";
import { count } from "@/lib/plan/plan";
import Bible, { type VerseRange } from "@/lib/bible/bible";

type YAxisUnit = "verses" | "chapters";

const color = "hsl(var(--chart-1))";
const muted = "hsl(var(--muted-foreground))";
const tick = { fontSize: 11, fill: muted };
const grid = <CartesianGrid vertical={false} stroke={muted} opacity={0.18} />;
const tip = (
  <Tooltip
    cursor={{ fill: muted, fillOpacity: 0.1 }}
    contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 13 }}
  />
);
const across = (key: string) => <XAxis dataKey={key} tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />;
const up = <YAxis tick={tick} tickLine={false} axisLine={false} width={44} tickFormatter={(n: number) => n.toLocaleString()} />;

const Stat = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <Surface className="flex flex-col-reverse justify-end p-5">
    {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
    <p className="text-2xl font-bold tracking-tight tabular-nums">{value}</p>
    <p className="text-sm text-muted-foreground">{label}</p>
  </Surface>
);

function Block({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  const teo = useTeo();
  return (
    <Surface className="min-w-0 p-5">
      <h2 className="font-semibold">{title}</h2>
      {note && !teo && <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>}
      <div className="mt-4">{children}</div>
    </Surface>
  );
}

const Chart = ({ title, note, empty, children }: { title: string; note: string; empty: boolean; children: React.ReactElement }) => (
  <Block title={title} note={note}>
    {empty ? (
      <div className="flex h-[220px] items-center justify-center rounded-lg border border-dashed border-foreground/15 text-sm text-muted-foreground">Nothing read yet</div>
    ) : (
      <ResponsiveContainer width="100%" height={220}>{children}</ResponsiveContainer>
    )}
  </Block>
);

export default function MetricsPage() {
  const teo = useTeo();
  // In the menu, in place of the Bible.
  const tab = useReadingPreferences().app !== "BIBLETRACKER" && teo;
  const { data: settings, isPending: settingsPending } = useUserSettings();
  const { data: allEntries = [], isLoading } = useLogEntries();
  const { data: filteredEntries = [] } = useFilteredLogEntries(settings?.look_back_date);
  const today = useTodayString();

  const lookBackDate = settings?.look_back_date || null;
  const [viewMode, setViewMode] = useState<"lookback" | "all">("lookback");
  const [yAxisUnit, setYAxisUnit] = useState<YAxisUnit>("verses");

  const entries = viewMode === "lookback" && lookBackDate ? filteredEntries : allEntries;
  const verseCounts = useDateVerseCounts(entries);
  const chapterCounts = useDateChapterCounts(entries);
  const activeCounts = yAxisUnit === "verses" ? verseCounts : chapterCounts;
  const unitLabel = yAxisUnit === "verses" ? "verses" : "chapters";

  const dailyGoal = settings?.daily_verse_count_goal ?? 86;

  // Sorted dates with reading
  const sortedDates = useMemo(
    () => Object.keys(activeCounts).sort(),
    [activeCounts]
  );

  const dateRange = useMemo(() => {
    if (sortedDates.length === 0) return [];
    const start = parseISO(sortedDates[0]);
    const end = parseISO(today);
    return eachDayOfInterval({ start, end }).map((d) => format(d, "yyyy-MM-dd"));
  }, [sortedDates, today]);

  // 1. Daily data
  const dailyData = useMemo(
    () =>
      dateRange.map((date) => ({
        date,
        label: format(parseISO(date), "MMM d"),
        count: activeCounts[date] || 0,
      })),
    [dateRange, activeCounts]
  );

  // 2. Cumulative data
  const cumulativeData = useMemo(() => {
    return dailyData.reduce<Array<{ date: string; label: string; count: number; cumulative: number }>>(
      (acc, d) => {
        const prev = acc.length > 0 ? acc[acc.length - 1].cumulative : 0;
        acc.push({ ...d, cumulative: prev + d.count });
        return acc;
      },
      []
    );
  }, [dailyData]);

  // 3. Weekly averages
  const weeklyData = useMemo(() => {
    if (dateRange.length === 0) return [];
    const weeks: Record<string, { total: number; days: number }> = {};
    for (const date of dateRange) {
      const d = parseISO(date);
      const weekStart = format(startOfWeek(d, { weekStartsOn: 0 }), "yyyy-MM-dd");
      if (!weeks[weekStart]) weeks[weekStart] = { total: 0, days: 0 };
      weeks[weekStart].total += activeCounts[date] || 0;
      weeks[weekStart].days += 1;
    }
    return Object.entries(weeks).map(([week, { total, days }]) => ({
      week: format(parseISO(week), "MMM d"),
      average: Math.round(total / days),
    }));
  }, [dateRange, activeCounts]);

  // 4. Monthly summaries
  const monthlyData = useMemo(() => {
    if (dateRange.length === 0) return [];
    const months: Record<string, number> = {};
    for (const date of dateRange) {
      const monthKey = format(parseISO(date), "MMM yyyy");
      months[monthKey] = (months[monthKey] || 0) + (activeCounts[date] || 0);
    }
    return Object.entries(months).map(([month, total]) => ({ month, total }));
  }, [dateRange, activeCounts]);

  // 5. Reading stats
  const readingStats = useMemo(() => {
    if (dateRange.length === 0)
      return { currentStreak: 0, longestStreak: 0, daysWithReading: 0, totalDays: 0, consistency: 0 };

    let currentStreak = 0;
    let longestStreak = 0;
    let streak = 0;
    let daysWithReading = 0;

    for (let i = dateRange.length - 1; i >= 0; i--) {
      const hasReading = (activeCounts[dateRange[i]] || 0) > 0;
      if (hasReading) daysWithReading++;
    }

    // Calculate streaks going forward
    for (const date of dateRange) {
      if ((activeCounts[date] || 0) > 0) {
        streak++;
        longestStreak = Math.max(longestStreak, streak);
      } else {
        streak = 0;
      }
    }

    // Current streak: count backwards from today
    // Today only counts once something is logged; until then it isn't broken.
    const last = dateRange.length - 1;
    for (let i = activeCounts[dateRange[last]] ? last : last - 1; i >= 0; i--) {
      if ((activeCounts[dateRange[i]] || 0) > 0) {
        currentStreak++;
      } else {
        break;
      }
    }

    const totalDays = dateRange.length;
    const consistency = totalDays > 0 ? Math.round((daysWithReading / totalDays) * 100) : 0;

    return { currentStreak, longestStreak, daysWithReading, totalDays, consistency };
  }, [dateRange, activeCounts]);

  const ranges: VerseRange[] = useMemo(
    () => entries.map((e) => ({ startVerseId: e.start_verse_id, endVerseId: e.end_verse_id })),
    [entries]
  );

  const completion = useMemo(() => {
    const books = Bible.getBooks().map((b) => ({
      newTestament: b.newTestament,
      total: Bible.getBookVerseCount(b.bibleOrder),
      read: Bible.countUniqueBookRangeVerses(b.bibleOrder, ranges),
    }));
    const sum = (list: typeof books) => ({
      read: list.reduce((n, b) => n + b.read, 0),
      total: list.reduce((n, b) => n + b.total, 0),
    });
    return {
      all: sum(books),
      old: sum(books.filter((b) => !b.newTestament)),
      new: sum(books.filter((b) => b.newTestament)),
      booksDone: books.filter((b) => b.read >= b.total).length,
      segments: Bible.generateBibleSegments(ranges),
    };
  }, [ranges]);
  const left = completion.all.total - completion.all.read;

  // Every window includes today.
  const versesSince = (from: string) =>
    Object.entries(verseCounts).reduce((n, [d, v]) => (d >= from && d <= today ? n + v : n), 0);
  const daysAgo = (n: number) => format(subDays(parseISO(today), n), "yyyy-MM-dd");
  const daysSinceStart = lookBackDate
    ? differenceInCalendarDays(parseISO(today), parseISO(lookBackDate)) + 1
    : 0;
  const pace = [
    ...(lookBackDate && daysSinceStart > 0
      ? [{ label: `Since ${format(parseISO(lookBackDate), "MMM d")}`, from: lookBackDate, days: daysSinceStart }]
      : []),
    { label: "Last 30 days", from: daysAgo(29), days: 30 },
    { label: "Last 7 days", from: daysAgo(6), days: 7 },
    { label: "Today", from: today, days: 1 },
  ].map(({ label, from, days }) => {
    const perDay = Math.round(versesSince(from) / days);
    const toGo = perDay > 0 ? Math.ceil(left / perDay) : null;
    return {
      label,
      perDay,
      toGo,
      finish: toGo === null ? null : format(addDays(parseISO(today), toGo), "MMM d, yyyy"),
    };
  });

  const back = { href: "/metrics", label: "You" };
  if (isLoading || settingsPending) return <Page title="Metrics" back={tab ? undefined : back}><Loading /></Page>;
  const chartKey = `${viewMode}-${yAxisUnit}`;
  const goal = yAxisUnit === "verses" && <ReferenceLine y={dailyGoal} stroke={muted} strokeDasharray="4 4" />;

  return (
    <Page title="Metrics" back={tab ? undefined : back}>
      {tab && (
        <List>
          <Row label="Books" href="/books" />
        </List>
      )}
      {lookBackDate && (
        <Segmented
          label="Period"
          value={viewMode}
          options={[
            { value: "lookback", label: `Since ${format(parseISO(lookBackDate), "MMM d, yyyy")}` },
            { value: "all", label: "All time" },
          ]}
          onChange={setViewMode}
        />
      )}

      <Block title="Bible completion">
        <div className="space-y-4">
          <ProgressBar label="Overall" current={completion.all.read} total={completion.all.total} />
          <ProgressBar label="Old Testament" current={completion.old.read} total={completion.old.total} />
          <ProgressBar label="New Testament" current={completion.new.read} total={completion.new.total} />
          <div className="space-y-2 pt-1">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Genesis</span>
              <span>Revelation</span>
            </div>
            <SegmentBar segments={completion.segments} height="h-4" />
          </div>
        </div>
      </Block>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Current streak" value={count(readingStats.currentStreak, "day")} />
        <Stat label="Longest streak" value={count(readingStats.longestStreak, "day")} />
        <Stat label="Days read" value={`${readingStats.consistency}%`} note={`${readingStats.daysWithReading} of ${readingStats.totalDays} days`} />
        <Stat label="Books finished" value={`${completion.booksDone} of 66`} />
        <Stat label="Verses left" value={left.toLocaleString()} />
        <Stat label="Verses logged" value={Object.values(verseCounts).reduce((n, v) => n + v, 0).toLocaleString()} note="Rereading included" />
      </div>

      <Block title="Pace" note="When you'd finish the Bible at each rate">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="pb-2"><span className="sr-only">Period</span></th>
              <th className="pb-2 text-right font-normal">Verses a day</th>
              <th className="pb-2 pl-3 text-right font-normal">Finish</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pace.map((p) => (
              <tr key={p.label}>
                <th scope="row" className="py-3 text-left font-normal whitespace-nowrap text-muted-foreground">{p.label}</th>
                <td className="py-3 text-right font-medium">{p.perDay.toLocaleString()}</td>
                <td className="py-3 pl-3 text-right font-medium whitespace-nowrap">{p.finish ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Block>

      <>
          <Segmented
            label="Count"
            value={yAxisUnit}
            options={[
              { value: "verses", label: "Verses" },
              { value: "chapters", label: "Chapters" },
            ]}
            onChange={setYAxisUnit}
          />
          <Chart empty={!dateRange.length} title="Each day" note={yAxisUnit === "verses" ? `The dashed line is your daily goal, ${dailyGoal} verses` : "Chapters read each day"}>
            <AreaChart key={chartKey} data={dailyData}>
              {grid}
              {across("label")}
              {up}
              {tip}
              {goal}
              <Area type="monotone" dataKey="count" name={unitLabel} stroke={color} fill={color} fillOpacity={0.12} strokeWidth={2} />
            </AreaChart>
          </Chart>
          <Chart empty={!dateRange.length} title="Running total" note={`All ${unitLabel} read so far`}>
            <LineChart key={chartKey} data={cumulativeData}>
              {grid}
              {across("label")}
              {up}
              {tip}
              <Line type="monotone" dataKey="cumulative" name={unitLabel} stroke={color} strokeWidth={2.5} dot={false} />
            </LineChart>
          </Chart>
          <Chart empty={!dateRange.length} title="Weekly average" note={`Average ${unitLabel} a day, by week`}>
            <BarChart key={chartKey} data={weeklyData}>
              {grid}
              {across("week")}
              {up}
              {tip}
              {goal}
              <Bar dataKey="average" name={unitLabel} fill={color} radius={[4, 4, 0, 0]} maxBarSize={40} />
            </BarChart>
          </Chart>
          <Chart empty={!dateRange.length} title="Each month" note={`Total ${unitLabel} a month`}>
            <BarChart key={chartKey} data={monthlyData}>
              {grid}
              {across("month")}
              {up}
              {tip}
              <Bar dataKey="total" name={unitLabel} fill={color} radius={[4, 4, 0, 0]} maxBarSize={40} />
            </BarChart>
          </Chart>
      </>
    </Page>
  );
}
