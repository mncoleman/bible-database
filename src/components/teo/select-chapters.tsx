"use client";

import { useRef, useState } from "react";
import { BigButton } from "@/components/simple/ui";
import { CHAPTERS, bookName, runText } from "@/lib/plan/plan";
import { cn } from "@/lib/utils";

/** The day's chapters as boxes to color in: drag across them to fill or clear
 *  many at once. Nothing is saved until Done. */
export function SelectChapters({
  chapters,
  read,
  busy,
  onDone,
}: {
  chapters: number[];
  read: ReadonlySet<number>;
  busy: boolean;
  onDone: (on: number[], off: number[]) => void;
}) {
  /** As it was when they started, so only what they changed is saved. */
  const [was] = useState(() => new Set(chapters.filter((x) => read.has(x))));
  const [picked, setPicked] = useState<ReadonlySet<number>>(was);
  const box = useRef<HTMLDivElement>(null);
  /** The first box decides whether the stroke fills or clears. */
  const stroke = useRef<{ fill: boolean; x: number; y: number } | null>(null);

  const at = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-chapter]");
    return el && box.current?.contains(el) ? Number(el.dataset.chapter) : null;
  };
  const paint = (list: number[], fill: boolean) =>
    setPicked((old) => {
      if (list.every((x) => old.has(x) === fill)) return old;
      const next = new Set(old);
      for (const x of list) if (fill) next.add(x); else next.delete(x);
      return next;
    });

  const books = new Map<number, number[]>();
  for (const x of chapters) books.set(CHAPTERS[x].b, [...(books.get(CHAPTERS[x].b) ?? []), x]);

  return (
    <>
      <div
        ref={box}
        role="group"
        aria-label="Chapters"
        className="space-y-3 select-none [-webkit-touch-callout:none]"
        onPointerDown={(e) => {
          if (busy || e.button !== 0 || !e.isPrimary) return;
          const first = at(e.clientX, e.clientY);
          if (first === null) return;
          stroke.current = { fill: !picked.has(first), x: e.clientX, y: e.clientY };
          paint([first], stroke.current.fill);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const s = stroke.current;
          if (!s || !e.isPrimary) return;
          // A quick finger skips over boxes, so everything along the way counts.
          const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - s.x, e.clientY - s.y) / 8));
          const hit = new Set<number>();
          for (let i = 1; i <= steps; i++) {
            const x = at(s.x + ((e.clientX - s.x) * i) / steps, s.y + ((e.clientY - s.y) * i) / steps);
            if (x !== null) hit.add(x);
          }
          stroke.current = { ...s, x: e.clientX, y: e.clientY };
          if (hit.size) paint([...hit], s.fill);
        }}
        onPointerUp={() => (stroke.current = null)}
        onPointerCancel={() => (stroke.current = null)}
      >
        {[...books].map(([b, list]) => (
          <div key={b} className="space-y-1.5">
            <p className="text-sm font-medium">{bookName(b)}</p>
            {/* The page still scrolls from beside or between the rows. */}
            <div className="flex w-fit touch-none flex-wrap gap-1.5">
              {list.map((x) => {
                const on = picked.has(x);
                return (
                  <button
                    key={x}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={runText({ a: x, z: x })}
                    data-chapter={x}
                    disabled={busy}
                    // The pointer is handled above. This is the keyboard, or a screen reader.
                    onClick={(e) => e.detail === 0 && paint([x], !on)}
                    className={cn(
                      "flex h-9 min-w-9 items-center justify-center rounded-md border border-dashed px-2 text-sm tabular-nums outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      on ? "border-primary bg-primary text-primary-foreground" : "border-foreground/40"
                    )}
                  >
                    {CHAPTERS[x].c}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <BigButton
        disabled={busy}
        onClick={() => onDone(chapters.filter((x) => picked.has(x) && !was.has(x) && !read.has(x)), chapters.filter((x) => !picked.has(x) && was.has(x) && read.has(x)))}
      >
        Done
      </BigButton>
    </>
  );
}
