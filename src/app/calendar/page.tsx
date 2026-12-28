"use client";

import { useState, useMemo } from "react";
import { Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameMonth, isToday } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  useLogEntries,
  useLogEntriesByDate,
  useCreateLogEntry,
  useUpdateLogEntry,
  useDeleteLogEntry,
} from "@/hooks/use-log-entries";
import { useDateVerseCounts } from "@/hooks/use-date-verse-counts";
import { useDayGoals } from "@/hooks/use-day-goals";
import { useReadingPreferences } from "@/hooks/use-reading-preferences";
import { useChapterUrl } from "@/hooks/use-chapter-url";
import { usePlanMarks } from "@/hooks/use-plan-marks";
import { useReadingPlan } from "@/hooks/use-reading-plan";
import { useTodayString } from "@/hooks/use-today";
import { DayCardBody } from "@/components/plan/day-card";
import { buildPlan, dayShort, dayText, fromIso, isDayRead, toIso, type PlanDay } from "@/lib/plan/plan";
import { LogEntryCard } from "@/components/bible/log-entry-card";
import { LogEntryForm } from "@/components/forms/log-entry-form";
import type { LogEntry } from "@/lib/types";
import { toast } from "sonner";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** What the plan has for a day. Phones only have room for the first book. */
function Planned({ day, done }: { day: PlanDay; done: boolean }) {
  const runs = dayShort(day);
  return (
    <span className={cn("w-full text-center font-normal text-muted-foreground", done && "opacity-60")}>
      <span className="hidden text-xs leading-tight sm:line-clamp-2">
        {runs.map((r) => `${r.book} ${r.chapters}`.trim()).join(", ")}
      </span>
      <span className="flex flex-col text-[0.625rem] leading-tight whitespace-nowrap sm:hidden">
        <span>{runs[0].book}</span>
        {runs[0].chapters && <span>{runs[0].chapters}</span>}
        {runs.length > 1 && <span>+{runs.length - 1}</span>}
      </span>
    </span>
  );
}

export default function CalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(
    format(new Date(), "yyyy-MM-dd")
  );

  const { data: entries = [] } = useLogEntries();
  const reading = useReadingPreferences();
  const verseCounts = useDateVerseCounts(entries);
  const goals = useDayGoals();

  const today = useTodayString();
  const { data: plan } = useReadingPlan();
  const chapterUrl = useChapterUrl();
  const planDays = useMemo(() => (plan ? buildPlan(plan).days : []), [plan]);
  const scheduled = useMemo(
    () => new Map(planDays.filter((d) => d.ch.length + d.extra.length > 0).map((d) => [toIso(d.d), d])),
    [planDays]
  );
  // Marking an earlier day as read logs it on that day, not today.
  const markOn = selectedDate && selectedDate < today ? selectedDate : today;
  const marks = usePlanMarks(plan ?? null, fromIso(markOn));
  const selectedPlan = selectedDate ? scheduled.get(selectedDate) : undefined;

  const { data: selectedDateEntries = [] } = useLogEntriesByDate(
    selectedDate || ""
  );

  const createEntry = useCreateLogEntry();
  const updateEntry = useUpdateLogEntry();
  const deleteEntry = useDeleteLogEntry();

  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<LogEntry | null>(null);

  const handleCreate = (entry: {
    date: string;
    start_verse_id: number;
    end_verse_id: number;
  }) => {
    setFormOpen(false);
    createEntry.mutate(entry, {
      onError: (error) => toast.error(error.message),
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
        onError: (error) => toast.error(error.message),
      }
    );
  };

  const handleDelete = (id: string) => {
    deleteEntry.mutate(id, {
      onError: (error) => toast.error(error.message),
    });
  };

  const days = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const allDays = eachDayOfInterval({ start: monthStart, end: monthEnd });

    const startPadding = getDay(monthStart);
    const paddedDays: (Date | null)[] = Array(startPadding).fill(null);
    paddedDays.push(...allDays);

    while (paddedDays.length % 7 !== 0) {
      paddedDays.push(null);
    }

    return paddedDays;
  }, [currentMonth]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Calendar</h1>

      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous month"
          onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h2 className="text-lg font-semibold">
          {format(currentMonth, "MMMM yyyy")}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next month"
          onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-center text-xs text-muted-foreground font-medium py-2"
          >
            {day}
          </div>
        ))}
        {days.map((day, i) => {
          if (!day) {
            return <div key={`pad-${i}`} />;
          }
          const dateStr = format(day, "yyyy-MM-dd");
          const count = verseCounts[dateStr] || 0;
          const isSelected = selectedDate === dateStr;
          const dailyGoal = goals.on(dateStr);
          const goalMet = count >= dailyGoal;
          const hasReading = count > 0;

          const pct = Math.min(count / dailyGoal, 1);
          const planned = scheduled.get(dateStr);
          const done = !!planned && isDayRead(planned, marks.read);

          return (
            <button
              key={dateStr}
              aria-pressed={isSelected}
              onClick={() => setSelectedDate(dateStr)}
              aria-label={`${format(day, "MMMM d")}${planned ? `, scheduled: ${dayText(planned)}${done ? ", read" : ""}` : ""}${count > 0 ? `, ${count} verses read` : ""}`}
              className={cn(
                "relative flex min-w-0 flex-col items-center justify-center p-1 rounded-md text-sm transition-colors min-h-[44px] gap-0.5",
                scheduled.size > 0 && "min-h-20 justify-start sm:min-h-16",
                !isSameMonth(day, currentMonth) && "text-muted-foreground/50",
                isSelected && "bg-accent ring-1 ring-ring",
                isToday(day) && !isSelected && "font-bold",
                !isSelected && "hover:bg-accent/50"
              )}
            >
              <span className="flex items-center gap-0.5">
                {format(day, "d")}
                {done && <Check className="h-3 w-3 text-blue-600 dark:text-blue-400" strokeWidth={3} />}
              </span>
              {planned && <Planned day={planned} done={done} />}
              {hasReading && (
                <div className="mt-auto w-full h-1 shrink-0 rounded-full bg-primary/15 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      goalMet ? "bg-primary" : "bg-primary/50"
                    )}
                    style={{ width: `${pct * 100}%` }}
                  />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected date detail */}
      {selectedDate && (
        <Card className="gap-0 p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold">
              {format(new Date(selectedDate + "T00:00:00"), "EEEE, MMMM d, yyyy")}
            </h3>
            <Button
              size="sm"
              onClick={() => setFormOpen(true)}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Log
            </Button>
          </div>
          <p className="text-sm text-muted-foreground mb-3">
            {verseCounts[selectedDate] || 0} verses read / {goals.on(selectedDate)} goal
          </p>
          {selectedPlan && (
            <div className="mb-4 border-y py-4">
              <DayCardBody
                day={selectedPlan}
                today={fromIso(today)!}
                title="Scheduled"
                detail={`Reading day ${planDays.indexOf(selectedPlan) + 1} of ${planDays.length}`}
                read={marks.read}
                busy={marks.busy}
                chapterUrl={chapterUrl}
                onToggle={() => marks.toggle(selectedPlan)}
                onToggleChapter={marks.toggleChapter}
              />
            </div>
          )}
          {selectedPlan && <h3 className="mb-2 font-semibold">Logged</h3>}
          {selectedDateEntries.length > 0 ? (
            <div className="space-y-2">
              {selectedDateEntries.map((entry) => (
                <LogEntryCard
                  key={entry.id}
                  entry={entry}
                  onEdit={(e) => setEditingEntry(e)}
                  onDelete={handleDelete}
                  bibleApp={reading.app}
                  bibleVersion={reading.version}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nothing logged on this date.
            </p>
          )}
        </Card>
      )}

      <LogEntryForm
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleCreate}
        initialValues={
          selectedDate
            ? { date: selectedDate, start_verse_id: 0, end_verse_id: 0 }
            : undefined
        }
        hideDate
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
        isLoading={updateEntry.isPending}
      />
    </div>
  );
}
