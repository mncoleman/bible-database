"use client";

import { useState, useMemo } from "react";
import {
  addDays,
  differenceInCalendarDays,
  format,
  parseISO,
  eachDayOfInterval,
  startOfWeek,
  subDays,
} from "date-fns";
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLogEntries, useFilteredLogEntries } from "@/hooks/use-log-entries";
import { useDateVerseCounts, useDateChapterCounts } from "@/hooks/use-date-verse-counts";
import { useUserSettings } from "@/hooks/use-user-settings";
import { useTodayString } from "@/hooks/use-today";
import { count } from "@/lib/plan/plan";
import { ProgressBar } from "@/components/bible/progress-bar";
import { SegmentBar } from "@/components/bible/segment-bar";
import Bible, { type VerseRange } from "@/lib/bible/bible";

type YAxisUnit = "verses" | "chapters";

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card className="justify-center gap-0 py-4">
      <CardContent className="px-4">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </CardContent>
    </Card>
  );
}

function ChartCard({
  title,
  note,
  empty,
  children,
}: {
  title: string;
  note: string;
  empty: boolean;
  children: React.ReactElement;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        <p className="text-xs text-muted-foreground">{note}</p>
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No reading data yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            {children}
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export default function MetricsPage() {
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

  const chartKey = `${viewMode}-${yAxisUnit}`;
  const chartColor = "hsl(var(--primary))";
  const mutedColor = "hsl(var(--muted-foreground))";
  const goalColor = "hsl(var(--chart-1))";

  if (isLoading || settingsPending) {
    return (
      <div>
        <h1 className="text-2xl font-bold mb-6">Metrics</h1>
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Metrics</h1>
        <div className="flex flex-wrap gap-3">
          {lookBackDate && (
            <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "lookback" | "all")}>
              <TabsList>
                <TabsTrigger value="lookback">
                  Since {format(parseISO(lookBackDate), "MMM d, yyyy")}
                </TabsTrigger>
                <TabsTrigger value="all">
                  All time
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        </div>
      </div>

      <Card data-guide="progress">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Bible completion</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-x-8 gap-y-4 lg:grid-cols-3">
            <ProgressBar label="Overall" current={completion.all.read} total={completion.all.total} />
            <ProgressBar label="Old Testament" current={completion.old.read} total={completion.old.total} />
            <ProgressBar label="New Testament" current={completion.new.read} total={completion.new.total} />
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Genesis</span>
              <span>Revelation</span>
            </div>
            <SegmentBar segments={completion.segments} height="h-4" />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Stat label="Current streak" value={count(readingStats.currentStreak, "day")} />
          <Stat label="Longest streak" value={count(readingStats.longestStreak, "day")} />
          <Stat
            label="Days read"
            value={`${readingStats.consistency}%`}
            note={`${readingStats.daysWithReading} of ${readingStats.totalDays} days`}
          />
          <Stat label="Books finished" value={`${completion.booksDone} of 66`} />
          <Stat label="Verses left" value={left.toLocaleString()} />
          <Stat
            label="Verses logged"
            value={Object.values(verseCounts).reduce((n, v) => n + v, 0).toLocaleString()}
            note={`${entries.length.toLocaleString()} ${entries.length === 1 ? "entry" : "entries"}, rereading included`}
          />
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Pace</CardTitle>
            <p className="text-xs text-muted-foreground">When you&apos;d finish the Bible at each rate</p>
          </CardHeader>
          <CardContent>
            <table className="w-full text-xs tabular-nums sm:text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-normal" />
                  <th className="pb-2 text-right font-normal">Verses a day</th>
                  <th className="pb-2 text-right font-normal">Days to go</th>
                  <th className="pb-2 text-right font-normal">Finish</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {pace.map((p) => (
                  <tr key={p.label}>
                    <th scope="row" className="py-2 text-left font-normal whitespace-nowrap text-muted-foreground">{p.label}</th>
                    <td className="py-2 text-right font-medium">{p.perDay.toLocaleString()}</td>
                    <td className="py-2 text-right font-medium">{p.toGo?.toLocaleString() ?? "—"}</td>
                    <td className="py-2 pl-3 text-right font-medium whitespace-nowrap">{p.finish ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <h2 className="text-lg font-semibold">Reading over time</h2>
        <Tabs value={yAxisUnit} onValueChange={(v) => setYAxisUnit(v as YAxisUnit)}>
          <TabsList>
            <TabsTrigger value="verses">
              Verses
            </TabsTrigger>
            <TabsTrigger value="chapters">
              Chapters
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Each day" note={yAxisUnit === "verses" ? `The dashed line is the daily goal, ${dailyGoal} verses` : "Chapters read each day"} empty={dateRange.length === 0}>
          <AreaChart key={chartKey} data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke={mutedColor} opacity={0.2} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: mutedColor }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis tick={{ fontSize: 11, fill: mutedColor }} tickLine={false} width={40} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "6px",
                    fontSize: 12,
                  }}
                />
                {yAxisUnit === "verses" && (
                  <ReferenceLine y={dailyGoal} stroke={goalColor} strokeDasharray="4 4" label="" />
                )}
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke={chartColor}
                  fill={chartColor}
                  fillOpacity={0.1}
                  strokeWidth={1.5}
                />
              </AreaChart>
        </ChartCard>
        <ChartCard title="Running total" note={`All ${unitLabel} read so far`} empty={dateRange.length === 0}>
          <LineChart key={chartKey} data={cumulativeData}>
                <CartesianGrid strokeDasharray="3 3" stroke={mutedColor} opacity={0.2} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: mutedColor }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis tick={{ fontSize: 11, fill: mutedColor }} tickLine={false} width={50} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "6px",
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="cumulative"
                  stroke={chartColor}
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
        </ChartCard>
        <ChartCard title="Weekly average" note={`Average ${unitLabel} a day, by week`} empty={dateRange.length === 0}>
          <BarChart key={chartKey} data={weeklyData}>
                <CartesianGrid strokeDasharray="3 3" stroke={mutedColor} opacity={0.2} />
                <XAxis
                  dataKey="week"
                  tick={{ fontSize: 11, fill: mutedColor }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis tick={{ fontSize: 11, fill: mutedColor }} tickLine={false} width={40} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "6px",
                    fontSize: 12,
                  }}
                />
                {yAxisUnit === "verses" && (
                  <ReferenceLine y={dailyGoal} stroke={goalColor} strokeDasharray="4 4" />
                )}
                <Bar dataKey="average" fill={chartColor} radius={[3, 3, 0, 0]} />
              </BarChart>
        </ChartCard>
        <ChartCard title="Each month" note={`Total ${unitLabel} a month`} empty={dateRange.length === 0}>
          <BarChart key={chartKey} data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke={mutedColor} opacity={0.2} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: mutedColor }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis tick={{ fontSize: 11, fill: mutedColor }} tickLine={false} width={50} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "6px",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="total" fill={chartColor} radius={[3, 3, 0, 0]} />
              </BarChart>
        </ChartCard>
      </div>
    </div>
  );
}
