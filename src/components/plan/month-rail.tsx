"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { MONTHS, dateOf, isDayRead, type PlanDay } from "@/lib/plan/plan";
import { cn } from "@/lib/utils";

/** Put on each month's section, so the rail can find it. */
export const monthKey = (day: number) => {
  const { y, m } = dateOf(day);
  return y * 12 + m;
};

const HEADER = 80;

/** How far down the page each month starts. The last number is the very bottom. */
function stops() {
  const bottom = document.documentElement.scrollHeight - window.innerHeight;
  const tops = [...document.querySelectorAll("[data-month]")].map((el) =>
    Math.min(bottom, el.getBoundingClientRect().top + window.scrollY - HEADER)
  );
  return [...tops, bottom];
}

/** Where the finger or mouse is, up and down. An iPhone's clientY is off by
 *  however far the page itself just scrolled, and dragging the bookmark scrolls
 *  it all the time, so touch goes by the screen. */
const heightOf = (e: React.PointerEvent) =>
  e.pointerType === "mouse" ? e.clientY : e.screenY / (window.visualViewport?.scale ?? 1);

type Props = { days: PlanDay[]; today: number; read: ReadonlySet<number> };

const WIDE = "(min-width: 64rem)";
const onWide = (cb: () => void) => {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** Only on computers. On a phone it got in the way of ordinary scrolling. */
export function MonthRail(props: Props) {
  const wide = useSyncExternalStore(onWide, () => window.matchMedia(WIDE).matches, () => false);
  return wide ? <Rail {...props} /> : null;
}

/** A bookmark that follows you through a long plan. Drag it, or choose a month.
 *  Each stretch of the rail fills in as that month gets read. */
function Rail({ days, today, read }: Props) {
  const rail = useRef<HTMLDivElement>(null);
  const ribbon = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [moving, setMoving] = useState(false);
  const [dragging, setDragging] = useState(false);
  // While it's held, the ribbon goes where the finger is and the page follows.
  const drag = useRef<{ pointer: number; from: number; at: number; height: number; stops: number[]; y: number; frame: number } | null>(null);
  /** Where the page was when it was let go. It stays put until the page moves. */
  const dropped = useRef<number | null>(null);

  const byMonth = new Map<number, PlanDay[]>();
  for (const d of days) byMonth.set(monthKey(d.d), [...(byMonth.get(monthKey(d.d)) ?? []), d]);
  const months = [...byMonth].map(([key, list]) => {
    const { y, m } = dateOf(list[0].d);
    return { key, name: MONTHS[m], year: y, read: list.filter((d) => isDayRead(d, read)).length / list.length };
  });
  const n = months.length;
  const now = months.findIndex((m) => m.key === monthKey(today));
  const { d: dayOfMonth, y, m } = dateOf(today);
  const todayAt = ((now + (dayOfMonth - 0.5) / new Date(y, m + 1, 0).getDate()) / n) * 100;
  const every = Math.ceil(n / 20);

  useEffect(() => {
    let frame = 0;
    let idle: ReturnType<typeof setTimeout>;
    const place = () => {
      frame = 0;
      const y = window.scrollY;
      if (drag.current) return true;
      if (dropped.current !== null && Math.abs(y - dropped.current) < 2) return true;
      dropped.current = null;
      const s = stops();
      let i = 0;
      while (i < n - 1 && y >= s[i + 1] - 1) i++;
      const part = Math.min(1, Math.max(0, (y - s[i]) / Math.max(1, s[i + 1] - s[i])));
      const at = y > 0 && y >= s[n] - 1 ? n : i + part;
      if (ribbon.current) ribbon.current.style.top = `${(at / n) * 100}%`;
      // Named for the month that fills the screen, not the last row of the one before.
      let shown = i;
      while (shown < n - 1 && s[shown + 1] < s[n] && y + window.innerHeight / 3 >= s[shown + 1]) shown++;
      setCurrent(at === n ? n - 1 : shown);
      return y > s[0] - window.innerHeight / 2;
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(() => {
        setMoving(place());
        clearTimeout(idle);
        idle = setTimeout(() => setMoving(false), 1000);
      });
    };
    place();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(idle);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", place);
    };
  }, [n]);

  // Without this, iPhones can take a drag this close to the edge as a swipe to
  // the next page. React's own touch listeners can't prevent that.
  useEffect(() => {
    const el = ribbon.current;
    const stop = (e: TouchEvent) => e.preventDefault();
    el?.addEventListener("touchstart", stop, { passive: false });
    return () => el?.removeEventListener("touchstart", stop);
  }, [n]);

  if (n < 2) return null;

  const follow = () => {
    const d = drag.current;
    if (!d || !ribbon.current) return;
    d.frame = 0;
    // Only how far it moved counts, so it doesn't jump to the finger either.
    const at = Math.min(n, Math.max(0, d.at + ((d.y - d.from) / d.height) * n));
    const i = Math.min(n - 1, Math.floor(at));
    ribbon.current.style.top = `${(at / n) * 100}%`;
    setCurrent(i);
    window.scrollTo({ top: d.stops[i] + (at - i) * (d.stops[i + 1] - d.stops[i]), behavior: "instant" });
  };

  const grab = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current || e.button !== 0 || !rail.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const y = heightOf(e);
    drag.current = {
      pointer: e.pointerId,
      from: y,
      at: (parseFloat(e.currentTarget.style.top || "0") / 100) * n,
      height: rail.current.offsetHeight,
      stops: stops(),
      y,
      frame: 0,
    };
    setDragging(true);
  };

  const release = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d?.pointer !== e.pointerId) return;
    if (d.frame) {
      cancelAnimationFrame(d.frame);
      follow();
    }
    drag.current = null;
    dropped.current = window.scrollY;
    setDragging(false);
  };

  const jump = (i: number) =>
    window.scrollTo({
      top: stops()[i],
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });

  // Outside the page itself, which slides sideways when you change pages.
  // Until it opens, only the thin line takes clicks: the names lie over the plan.
  return createPortal(
    <nav
      aria-label="Months in this plan"
      className="group pointer-events-none fixed right-0 top-1/2 z-40 -translate-y-1/2 py-3 pl-3 print:hidden"
    >
      {/* The names only need a background where they'd sit on top of the plan. */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 rounded-l-xl border border-r-0 bg-popover opacity-0 shadow-lg transition-opacity min-[90rem]:hidden",
          "group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:opacity-100",
          dragging && "opacity-100"
        )}
      />
      <div ref={rail} className="relative flex flex-col pr-1.5 min-[90rem]:pr-3" style={{ height: `min(60vh, ${n * 2.75}rem)` }}>
        {months.map((month, i) => (
          <button
            key={month.key}
            type="button"
            onClick={() => jump(i)}
            aria-label={`${month.name} ${month.year}`}
            aria-current={i === current ? "true" : undefined}
            className="flex min-h-0 flex-1 items-stretch justify-end gap-3"
          >
            <span
              className={cn(
                "text-xs leading-none transition-[opacity,color] min-[90rem]:pointer-events-auto min-[90rem]:opacity-100",
                "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:opacity-100",
                dragging && "opacity-100",
                i === current ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {i % every === 0 && month.name.slice(0, 3)}
            </span>
            <span className="pointer-events-auto -mr-1.5 flex pr-1.5 min-[90rem]:-mr-3 min-[90rem]:pr-3">
              <span className="relative my-px w-[3px] overflow-hidden rounded-full bg-foreground/15">
                <span className="absolute inset-x-0 top-0 bg-primary" style={{ height: `${month.read * 100}%` }} />
              </span>
            </span>
          </button>
        ))}
        {now >= 0 && (
          <span
            aria-hidden
            className="pointer-events-none absolute right-0.5 h-0.5 w-[11px] rounded bg-blue-600 dark:bg-blue-500 min-[90rem]:right-2"
            style={{ top: `${todayAt}%` }}
          />
        )}
        <div
          ref={ribbon}
          aria-hidden
          onPointerDown={grab}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d?.pointer !== e.pointerId) return;
            d.y = heightOf(e);
            d.frame ||= requestAnimationFrame(follow);
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
          className="pointer-events-auto absolute right-0 flex h-11 w-4 -translate-y-1/2 cursor-grab touch-none items-center justify-end active:cursor-grabbing"
        >
          <span
            className={cn(
              "pointer-events-none absolute right-9 whitespace-nowrap rounded-lg border bg-popover px-3 py-1.5 text-sm font-medium text-popover-foreground shadow-lg transition-opacity",
              dragging || moving ? "opacity-100" : "opacity-0",
              !dragging && "group-hover:opacity-0 min-[90rem]:opacity-0",
              dragging && "right-20"
            )}
          >
            {months[Math.min(current, n - 1)].name} {months[Math.min(current, n - 1)].year}
          </span>
          {/* A ribbon hanging out of the side of the page. */}
          <span
            className={cn(
              "h-3.5 bg-blue-600 transition-[width] dark:bg-blue-500",
              dragging ? "w-7 shrink-0" : "w-[1.125rem] shrink-0 min-[90rem]:w-6"
            )}
            style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%, 0.35rem 50%)" }}
          />
        </div>
      </div>
    </nav>,
    document.body
  );
}
