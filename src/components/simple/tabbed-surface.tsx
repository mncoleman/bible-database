"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** `y` is where the tab starts, below whatever stands taller beside it. */
type Shape = { w: number; h: number; y: number; top: number; left: number; r: number };

/** How far the curve reaches out from the tab. The edge looks flat for about
 *  half of it. */
const CURVE = 30;

/** One line around the card and its tab, flowing from one into the other. */
function outline({ w, h, top, left, r }: Shape) {
  const from = Math.max(r, left - CURVE);
  const to = left + 14;
  const bend = (to - from) * 0.5;
  return [
    `M0 ${top + r}A${r} ${r} 0 0 1 ${r} ${top}`,
    `H${from}C${from + bend} ${top} ${to - bend} 0 ${to} 0`,
    `H${w - r}A${r} ${r} 0 0 1 ${w} ${r}`,
    `V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}`,
    `H${r}A${r} ${r} 0 0 1 0 ${h - r}Z`,
  ].join("");
}

/** A glass card with a tab growing out of its top right corner. The two are
 *  drawn as one shape: see-through pieces would show where they overlap. */
export function TabbedSurface({ tab, beside, night, className, children }: { tab: React.ReactNode; /** Night blue instead of glass. */ night?: boolean; /** Stands on the open edge next to the tab. */ beside?: React.ReactNode; className?: string; children: React.ReactNode }) {
  const id = useId();
  const all = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [shape, setShape] = useState<Shape | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      if (!all.current || !top.current || !body.current) return;
      const a = all.current.getBoundingClientRect();
      const t = top.current.getBoundingClientRect();
      const r = parseFloat(getComputedStyle(body.current).borderBottomLeftRadius) || 0;
      const y = t.top - a.top;
      setShape({ w: a.width, h: a.height - y, y, top: t.height, left: t.left - a.left, r });
    };
    measure();
    const watch = new ResizeObserver(measure);
    for (const el of [all.current, top.current]) if (el) watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const d = shape ? outline(shape) : "";
  return (
    <div ref={all} className="relative isolate text-card-foreground">
      <svg aria-hidden className={cn("tabbed-glass pointer-events-none absolute left-0 -z-10 w-full", night && "night")} style={{ top: shape?.y, height: shape?.h }}>
        <defs>
          <clipPath id={`${id}c`}>
            <path d={d} />
          </clipPath>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className="shine-a" />
            <stop offset="0.5" className="shine-b" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g clipPath={`url(#${id}c)`}>
          <path d={d} className="fill" />
          <path d={d} fill={`url(#${id}g)`} />
          <path d={d} className="inner" />
          <path d={d} className="edge" />
        </g>
      </svg>
      <div className="flex items-end justify-between">
        <div className="min-w-0 flex-1" style={{ paddingRight: CURVE / 2 }}>{beside}</div>
        <div ref={top} className={cn("shrink-0", night && "night")}>
          {tab}
        </div>
      </div>
      <div ref={body} className={cn("tabbed-body rounded-xl rounded-tr-none", night && "night", className)}>
        {children}
      </div>
    </div>
  );
}
