"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MONTHS, WEEKDAYS, dateOf, dayNumber, shortDate } from "@/lib/plan/plan";
import { cn } from "@/lib/utils";

export function DateButton({
  label,
  value,
  min,
  max,
  today,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  today: number;
  onChange: (day: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(0);
  const y = Math.floor(month / 12);
  const m = month % 12;
  const first = dayNumber(y, m, 1);
  const length = dayNumber(y, m + 1, 0) - first + 1;

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        const d = dateOf(value);
        setMonth(d.y * 12 + d.m);
        setOpen(o);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-auto flex-1 flex-col items-start gap-0 px-3 py-1.5">
          <span className="text-xs font-normal text-muted-foreground">{label}</span>
          {shortDate(value, true)}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3">
        <div className="mb-2 flex items-center justify-between">
          <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => setMonth(month - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium">{MONTHS[m]} {y}</span>
          <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => setMonth(month + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div className="grid grid-cols-7 gap-0.5 text-center text-sm tabular-nums">
          {WEEKDAYS.map((w) => (
            <span key={w} className="py-1 text-xs text-muted-foreground">{w.slice(0, 2)}</span>
          ))}
          {Array.from({ length }, (_, i) => {
            const d = first + i;
            return (
              <button
                key={d}
                type="button"
                aria-label={shortDate(d, true)}
                aria-pressed={d === value}
                disabled={(min !== undefined && d < min) || (max !== undefined && d > max)}
                style={i === 0 ? { gridColumnStart: dateOf(first).w + 1 } : undefined}
                onClick={() => {
                  onChange(d);
                  setOpen(false);
                }}
                className={cn(
                  "h-9 rounded-md hover:bg-foreground/10 disabled:pointer-events-none disabled:opacity-30",
                  d === today && "font-bold underline underline-offset-4",
                  d === value && "bg-primary text-primary-foreground hover:bg-primary"
                )}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
