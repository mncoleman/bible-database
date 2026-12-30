"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { readingLink } from "@/lib/bible/bible-apps";
import { POP, addTouchTarget } from "@/lib/drag-haptic";
import { cn } from "@/lib/utils";

/** The furthest the button follows the finger, and how far the finger has to go. */
const REACH = 24;
const ENOUGH = 26;
/** Less than this is a tap with an unsteady finger. */
const SLOP = 6;
/** Held still this long, it's marked too. Shorter than Android's own long press. */
const HOLD_MS = 420;
const FILL_MS = 620;
const DRAIN_MS = 280;

type Pull = { x: number; y: number };

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Small circles flying out from the button. They live on the page itself, so a
 *  card can't cut them off. */
function sparkle(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.className = "pointer-events-none fixed z-40";
  layer.style.left = `${box.left + box.width / 2}px`;
  layer.style.top = `${box.top + box.height / 2}px`;
  document.body.append(layer);
  const flights = Array.from({ length: 16 }, (_, i) => {
    const dot = document.createElement("span");
    const size = 3 + Math.random() * 4;
    dot.className = "absolute rounded-full bg-primary dark:bg-white";
    dot.style.cssText = `width:${size}px;height:${size}px;left:${-size / 2}px;top:${-size / 2}px`;
    layer.append(dot);
    const angle = ((i + Math.random() * 0.8) / 16) * Math.PI * 2;
    const far = 34 + Math.random() * 30;
    const at = (d: number, scale: number) =>
      `translate(${Math.cos(angle) * d}px, ${Math.sin(angle) * d}px) scale(${scale})`;
    return dot.animate(
      [
        { transform: at(12, 0.4), opacity: 0 },
        { transform: at(far * 0.55, 1), opacity: 1, offset: 0.3 },
        { transform: at(far, 0), opacity: 0 },
      ],
      { duration: 480 + Math.random() * 320, easing: "cubic-bezier(0.15, 0.7, 0.4, 1)", fill: "both" }
    ).finished;
  });
  void Promise.allSettled(flights).then(() => layer.remove());
}

/** A chapter of the day's reading. A tap opens it. Dragging it any way and
 *  letting go marks it as read, or as unread if it already was. So does holding
 *  it, where `holds` is on. */
export function ChapterButton({
  url,
  label,
  read,
  onToggle,
  children,
  holds = false,
}: {
  url: string;
  label: string;
  read: boolean;
  /** Returns false when it can't be marked, so nothing should fill. */
  onToggle: () => boolean;
  children: React.ReactNode;
  /** Holding it marks it too. */
  holds?: boolean;
}) {
  // In this app it opens without a page load.
  const inApp = holds && url.startsWith("/");
  const ref = useRef<HTMLAnchorElement>(null);
  const [fill, setFill] = useState<{ to: boolean; from: Pull } | null>(null);
  const latest = useRef({ read, onToggle });
  useEffect(() => {
    latest.current = { read, onToggle };
  });

  useEffect(() => {
    const el = ref.current!;
    let start: Pull | null = null;
    let pull: Pull = { x: 0, y: 0 };
    let dragging = false;
    let out = false;
    let skipClick = false;
    let held = false;
    let hold: ReturnType<typeof setTimeout> | undefined;
    let unskip: ReturnType<typeof setTimeout> | undefined;
    let done: ReturnType<typeof setTimeout> | undefined;
    let shoot: ReturnType<typeof setTimeout> | undefined;

    const toggle = (from: Pull) => {
      const to = !latest.current.read;
      if (!latest.current.onToggle()) return;
      if (calm()) return;
      clearTimeout(done);
      setFill({ to, from });
      done = setTimeout(() => setFill(null), to ? FILL_MS : DRAIN_MS);
      if (to) shoot = setTimeout(() => sparkle(el), 170);
    };

    const begin = (x: number, y: number) => {
      start = { x, y };
      pull = { x: 0, y: 0 };
      dragging = skipClick = out = held = false;
      clearTimeout(hold);
      if (holds) hold = setTimeout(() => {
        if (!start || dragging) return;
        held = true;
        start = null;
        navigator.vibrate?.(18);
        toggle({ x: 0, y: 1 });
      }, HOLD_MS);
    };
    const drag = (x: number, y: number) => {
      if (!start) return;
      if (!dragging) {
        dragging = true;
        clearTimeout(hold);
        el.getAnimations().forEach((a) => a instanceof CSSTransition || a.cancel());
        el.dataset.dragging = "";
      }
      pull = { x: x - start.x, y: y - start.y };
      const far = Math.hypot(pull.x, pull.y) || 1;
      // Barely gives until it pops out. Then it follows, and resists more and more.
      const shown = far < POP ? far * 0.3 : REACH * (1 - Math.exp(-far / REACH));
      el.style.transform = `translate(${(pull.x / far) * shown}px, ${(pull.y / far) * shown}px)`;
      const enough = far >= ENOUGH;
      if (enough !== "ready" in el.dataset) {
        if (enough) el.dataset.ready = "";
        else delete el.dataset.ready;
      }
      if (out !== far >= POP) {
        out = !out;
        navigator.vibrate?.(12);
      }
    };
    // The browser may still send a click after a drag or a hold.
    const noClick = () => {
      skipClick = true;
      clearTimeout(unskip);
      unskip = setTimeout(() => (skipClick = false), 350);
    };
    const end = (release: boolean) => {
      const was = dragging;
      clearTimeout(hold);
      start = null;
      dragging = false;
      if (held) {
        held = false;
        noClick();
      }
      if (!was) return;
      if (out) navigator.vibrate?.(18);
      out = false;
      const back = el.style.transform;
      const go = release && "ready" in el.dataset;
      delete el.dataset.dragging;
      delete el.dataset.ready;
      el.style.transform = "";
      const [bx, by] = (back.match(/-?[\d.]+(?=px)/g) ?? ["0", "0"]).map(Number);
      if (!calm()) {
        el.animate(
          [1, -0.32, 0.12, 0].map((k, i) => ({
            transform: `translate(${bx * k}px, ${by * k}px)`,
            offset: [0, 0.4, 0.7, 1][i],
            easing: "ease-in-out",
          })),
          { duration: 420 }
        );
      }
      noClick();
      if (go) toggle(pull);
    };

    const moveTo = (x: number, y: number) => {
      if (start && (dragging || Math.hypot(x - start.x, y - start.y) >= SLOP)) drag(x, y);
    };

    // touch-action keeps the page still, so nothing needs preventing. On iPhones
    // these come through the switch that gives the ticks instead.
    const touchStart = (e: TouchEvent) => {
      if (e.touches.length > 1) return end(false);
      begin(e.touches[0].clientX, e.touches[0].clientY);
    };
    const touchMove = (e: TouchEvent) => moveTo(e.touches[0].clientX, e.touches[0].clientY);
    const touchEnd = () => end(true);
    const touchCancel = () => end(false);

    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      begin(e.clientX, e.clientY);
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !start) return;
      // The release never came: another button was pressed, or a menu took it.
      if (!(e.buttons & 1)) return end(true);
      if (dragging || Math.hypot(e.clientX - start.x, e.clientY - start.y) >= 5) drag(e.clientX, e.clientY);
    };
    const up = (e: PointerEvent) => e.pointerType === "mouse" && end(true);
    const cancel = (e: PointerEvent) => e.pointerType === "mouse" && end(false);
    // Nothing more will be heard of this drag, so the button goes back. After a
    // normal release there's nothing left to do here.
    const lost = (e: PointerEvent) => e.pointerType === "mouse" && start && end(false);
    const away = () => start && end(false);
    // Anywhere on the page, in case the button itself isn't told.
    const released = (e: PointerEvent) => e.pointerType === "mouse" && start && end(true);
    window.addEventListener("pointerup", released);
    window.addEventListener("mouseup", away);
    window.addEventListener("blur", away);

    const click = (e: MouseEvent) => {
      if (!skipClick) return;
      e.preventDefault();
      e.stopPropagation();
    };
    // A long press would open the browser's link menu over the drag.
    const menu = (e: Event) => (start || held) && e.preventDefault();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") end(false);
      // Only for someone using the keyboard: after a click, Space scrolls.
      if (e.key !== " " || e.repeat || !el.matches(":focus-visible")) return;
      e.preventDefault();
      toggle({ x: 0, y: 1 });
    };

    const stop = addTouchTarget(el, { start: begin, move: moveTo, end, moved: () => dragging || held });

    const on: [string, (e: never) => unknown, AddEventListenerOptions?][] = [
      ["touchstart", touchStart, { passive: true }],
      ["touchmove", touchMove, { passive: true }],
      ["touchend", touchEnd],
      ["touchcancel", touchCancel],
      ["pointerdown", down],
      ["pointermove", move],
      ["pointerup", up],
      ["pointercancel", cancel],
      ["lostpointercapture", lost],
      ["click", click],
      ["contextmenu", menu],
      ["keydown", key],
    ];
    on.forEach(([type, fn, options]) => el.addEventListener(type, fn as EventListener, options));
    return () => {
      on.forEach(([type, fn, options]) => el.removeEventListener(type, fn as EventListener, options));
      window.removeEventListener("pointerup", released);
      window.removeEventListener("mouseup", away);
      window.removeEventListener("blur", away);
      [unskip, done, shoot, hold].forEach(clearTimeout);
      stop();
    };
    // The other kind of link is another element, which needs its own listeners.
  }, [holds, inApp]);

  const filled = fill ? fill.to : read;
  const far = fill ? Math.hypot(fill.from.x, fill.from.y) || 1 : 1;
  const Tag = inApp ? Link : "a";
  return (
    <Tag
      ref={ref}
      {...readingLink(url)}
      draggable={false}
      aria-label={`Read ${label}${read ? ", marked as read" : ""}`}
      aria-keyshortcuts="Space"
      title={`Click to open. ${holds ? "Hold or swipe" : "Drag"} to mark as ${read ? "unread" : "read"}.`}
      className={cn(
        "relative z-10 flex h-9 min-w-9 touch-none select-none items-center justify-center rounded-md border px-2 text-sm tabular-nums transition-[background-color,border-color,box-shadow] [-webkit-touch-callout:none]",
        "data-dragging:z-20 data-dragging:cursor-grabbing data-dragging:shadow-lg data-ready:ring-2 data-ready:ring-foreground/70",
        read && !fill
          ? // No fade: it takes over from the liquid, and would blink.
            "border-transparent bg-primary transition-none"
          : "border-foreground/15 hover:bg-foreground/10"
      )}
    >
      {fill && (
        <span
          aria-hidden
          className="chapter-fill"
          data-to={fill.to ? "in" : "out"}
          // The liquid comes in from the side it was pulled to.
          style={{ "--from-x": `${(fill.from.x / far) * 82}%`, "--from-y": `${(fill.from.y / far) * 82}%`, "--fill-ms": `${fill.to ? FILL_MS : DRAIN_MS}ms` } as React.CSSProperties}
        >
          <i />
          <i />
        </span>
      )}
      <span className={cn("relative transition-colors duration-200", fill && (fill.to ? "delay-200" : "delay-100 duration-100"), filled && "text-primary-foreground")}>
        {children}
      </span>
    </Tag>
  );
}
