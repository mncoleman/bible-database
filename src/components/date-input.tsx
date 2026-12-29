"use client";

import { useRef, useState } from "react";
import { addDays, addMonths, addYears, endOfMonth, endOfWeek, format, isValid, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMouse } from "@/hooks/use-mouse";
import { useTodayString } from "@/hooks/use-today";
import { cn } from "@/lib/utils";

const iso = (d: Date) => format(d, "yyyy-MM-dd");

type Props = {
  id: string;
  /** "yyyy-mm-dd", or empty. */
  value: string;
  onChange: (value: string) => void;
  min?: string;
  className?: string;
};

/** A date box: the app's own calendar with a mouse, the device's by touch. */
export function DateInput(props: Props) {
  const mouse = useMouse();
  if (mouse) return <DatePicker {...props} />;
  const { id, value, onChange, min, className } = props;
  return <Input id={id} type="date" value={value} min={min} onChange={(e) => onChange(e.target.value)} className={className} />;
}

function DatePicker({ id, value, onChange, min, className }: Props) {
  const [open, setOpen] = useState(false);
  const chosen = value && isValid(parseISO(value)) ? parseISO(value) : null;
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          className={cn("border-input dark:bg-input/30 dark:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-ring/50 relative z-10 flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-transparent px-3 text-left text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px]", className)}
        >
          <span className={cn(!chosen && "text-muted-foreground")}>
            {chosen ? format(chosen, "EEE, MMM d, yyyy") : "Choose a date"}
          </span>
          <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        className="w-auto p-3"
        aria-label="Choose a date"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-day][tabindex="0"]')?.focus();
        }}
      >
        <Calendar chosen={chosen} min={min} onPick={pick} />
      </PopoverContent>
    </Popover>
  );
}

const cell =
  "flex items-center justify-center rounded-md text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30";

function Calendar({
  chosen,
  min,
  onPick,
}: {
  chosen: Date | null;
  min?: string;
  onPick: (iso: string) => void;
}) {
  const today = useTodayString();
  const allowed = (v: string) => !min || v >= min;
  // The day the arrow keys are on. Its month is the one shown.
  const [at, setAt] = useState(() => chosen ?? parseISO(allowed(today) ? today : min!));
  const [months, setMonths] = useState(false);
  const grid = useRef<HTMLDivElement>(null);

  const go = (d: Date) => {
    setAt(d);
    requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-day="${iso(d)}"]`)?.focus());
  };
  const step = (n: number) => setAt(months ? addYears(at, n) : addMonths(at, n));

  const first = startOfWeek(startOfMonth(at));
  const weeks = Math.round((endOfWeek(endOfMonth(at)).getTime() - first.getTime()) / 6048e5);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const to = {
      ArrowLeft: () => addDays(at, -1),
      ArrowRight: () => addDays(at, 1),
      ArrowUp: () => addDays(at, -7),
      ArrowDown: () => addDays(at, 7),
      PageUp: () => addMonths(at, -1),
      PageDown: () => addMonths(at, 1),
    }[e.key];
    if (!to) return;
    e.preventDefault();
    go(to());
  };

  return (
    <div className="w-64">
      <div className="mb-2 flex items-center justify-between">
        <Button type="button" variant="ghost" size="sm" className="-ml-1 px-2 font-semibold" onClick={() => setMonths(!months)} aria-expanded={months}>
          {format(at, months ? "yyyy" : "MMMM yyyy")}
        </Button>
        <div className="flex">
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => step(-1)} aria-label={months ? "Year before" : "Month before"}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => step(1)} aria-label={months ? "Year after" : "Month after"}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {months ? (
        <div className="grid grid-cols-3 gap-1">
          {Array.from({ length: 12 }, (_, m) => {
            const d = new Date(at.getFullYear(), m, 1);
            return (
              <button
                key={m}
                type="button"
                disabled={!allowed(iso(endOfMonth(d)))}
                aria-pressed={m === at.getMonth()}
                className={cn(cell, "h-12 hover:bg-accent", m === at.getMonth() && "bg-accent font-medium")}
                onClick={() => {
                  setAt(d);
                  setMonths(false);
                }}
              >
                {format(d, "MMM")}
              </button>
            );
          })}
        </div>
      ) : (
        <div ref={grid} onKeyDown={onKeyDown}>
          <div aria-hidden className="grid grid-cols-7 text-center text-xs text-muted-foreground">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <span key={d} className="py-1.5">
                {d}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: weeks * 7 }, (_, i) => {
              const d = addDays(first, i);
              const v = iso(d);
              const on = !!chosen && v === iso(chosen);
              return (
                <button
                  key={v}
                  type="button"
                  data-day={v}
                  tabIndex={v === iso(at) ? 0 : -1}
                  disabled={!allowed(v)}
                  aria-label={format(d, "EEEE, MMMM d, yyyy")}
                  aria-pressed={on}
                  aria-current={v === today ? "date" : undefined}
                  onClick={() => onPick(v)}
                  className={cn(
                    cell,
                    "h-9 hover:bg-accent",
                    d.getMonth() !== at.getMonth() && "text-muted-foreground/60",
                    v === today && "font-semibold text-blue-600 dark:text-blue-400",
                    on && "bg-primary font-semibold text-primary-foreground hover:bg-primary/90 dark:text-primary-foreground"
                  )}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-2 flex justify-end border-t pt-2">
        <Button type="button" variant="ghost" size="sm" disabled={!allowed(today)} onClick={() => onPick(today)}>
          Today
        </Button>
      </div>
    </div>
  );
}
