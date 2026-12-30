/** Two ticks during a swipe on iPhone, where web pages have no vibration.
 *
 *  Safari ticks when its own on/off switch flips under a moving finger. So one
 *  invisible switch lies over all the buttons, and is slid sideways beneath the
 *  finger when a tick is wanted.
 *
 *  Safari only starts following a finger 200 ms after it lands, and a quick swipe
 *  is over by then. But it stops following when it handles the end of a touch, so
 *  that is kept from it: from the second swipe on, ticks come at once. That's why
 *  the buttons share a switch. While it follows, Safari may send other taps to the
 *  switch, so touching anything else resets it first.
 *  (WebKit, CheckboxSwitch::handleTouchEvent.)
 *
 *  Sliding the switch comes from ios-haptics 3.4.0,
 *  https://github.com/tijnjh/ios-haptics, Copyright (c) tijnjh, MIT License. */

const FOLLOWS_AFTER_MS = 210;
/** Between the ticks. Chosen by feel, over 48 and 64. */
const GAP_MS = 32;
/** Far wider than any swipe, so moving the finger can't flip it by itself. */
const WIDTH = 2400;
const RESET_AFTER_MS = 30_000;

/** How far out a button pops free of its place, with a tick. */
export const POP = 10;

/** What a button does with a touch. The switch is on top, so it gets them all and
 *  passes them on. */
export type TouchTarget = {
  start: (x: number, y: number) => void;
  move: (x: number, y: number) => void;
  /** False when the touch was called off. */
  end: (release: boolean) => void;
  /** Whether it has moved enough to be more than a tap. */
  moved: () => boolean;
};

const targets = new Map<HTMLElement, TouchTarget>();

/** Lets a button be used through the switch. Returns how to stop. */
export function addTouchTarget(el: HTMLElement, target: TouchTarget) {
  targets.set(el, target);
  return () => void targets.delete(el);
}

const isIPhone = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export type SwipeHaptics = {
  /** Call when the buttons may have moved. */
  fit: () => void;
  remove: () => void;
};

/** Covers the buttons inside `box`, which has to be positioned. Null where this
 *  isn't needed or can't work, and the buttons get their own touches. */
export function swipeHaptics(box: HTMLElement): SwipeHaptics | null {
  if (!isIPhone()) return null;
  const input = document.createElement("input");
  if (!("switch" in input)) return null;
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.tabIndex = -1;
  input.style.cssText = `position:absolute;margin:0;top:0;height:100%;width:${WIDTH}px;direction:ltr;touch-action:none`;
  const cover = document.createElement("div");
  cover.setAttribute("aria-hidden", "true");
  cover.style.cssText =
    "position:absolute;inset:0;margin:0;overflow:clip;z-index:30;opacity:0.01;touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none";
  cover.append(input);
  box.append(cover);

  /** Where Safari thinks the switch is, on or off. */
  let on = false;
  /** When Safari started following, or will. */
  let followsFrom = Infinity;
  let touch: { el: HTMLElement; target: TouchTarget; x: number; y: number; ticks: number; tickedAt: number } | null = null;
  let touchedAt = -Infinity;
  let ignoreClicksUntil = -Infinity;
  let idle: ReturnType<typeof setTimeout> | undefined;

  const buttons = () => [...targets.keys()].filter((el) => box.contains(el));

  // Only the buttons themselves are covered, so the page scrolls from between them.
  const fit = () => {
    const shape = buttons().map((el) => `M${el.offsetLeft} ${el.offsetTop}h${el.offsetWidth}v${el.offsetHeight}h${-el.offsetWidth}Z`);
    cover.style.clipPath = shape.length ? `path("${shape.join("")}")` : "inset(50%)";
  };

  /** Puts the finger well inside the switch's off half or its on half. */
  const place = (to: boolean, x: number) => {
    on = to;
    input.style.left = `${x - box.getBoundingClientRect().left - WIDTH * (to ? 0.8 : 0.2)}px`;
    input.getBoundingClientRect();
  };

  const reset = () => {
    clearTimeout(idle);
    followsFrom = Infinity;
    // Either of these makes Safari let go, depending on its version.
    input.checked = true;
    input.checked = false;
    input.removeAttribute("switch");
    input.setAttribute("switch", "");
    on = false;
  };

  /** Lets go of a button whose touch will never end, like when the app is left. */
  const drop = () => {
    const held = touch;
    touch = null;
    held?.target.end(false);
    reset();
  };

  const buttonAt = (x: number, y: number) =>
    buttons().find((el) => {
      const r = el.getBoundingClientRect();
      return x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1;
    });

  const start = (e: TouchEvent) => {
    if (e.touches.length > 1 || touch) return end(e, false);
    const { clientX: x, clientY: y } = e.touches[0];
    const el = buttonAt(x, y);
    if (!el) return;
    clearTimeout(idle);
    const now = performance.now();
    if (now < followsFrom) followsFrom = now + FOLLOWS_AFTER_MS;
    // 200 ms into any touch, Safari goes back to the switch's real state, which is off.
    place(now - touchedAt < FOLLOWS_AFTER_MS && on, x);
    touchedAt = now;
    touch = { el, target: targets.get(el)!, x, y, ticks: 0, tickedAt: 0 };
    touch.target.start(x, y);
  };

  const move = (e: TouchEvent) => {
    if (!touch) return;
    const { clientX: x, clientY: y } = e.touches[0];
    touch.target.move(x, y);
    const now = performance.now();
    if (now < followsFrom || touch.ticks > 1) return;
    const due = touch.ticks ? now - touch.tickedAt >= GAP_MS : Math.hypot(x - touch.x, y - touch.y) >= POP;
    if (!due) return;
    // Safari looks at the switch right after this runs.
    place(!on, touch.x);
    touch.ticks++;
    touch.tickedAt = now;
  };

  const finish = (e: TouchEvent) => end(e, e.type === "touchend");
  function end(e: TouchEvent, release: boolean) {
    if (!touch) return;
    if (e.cancelable && e.type !== "touchstart") e.preventDefault();
    const { el, target } = touch;
    touch = null;
    ignoreClicksUntil = performance.now() + 700;
    const tap = release && !target.moved();
    target.end(release);
    if (tap || !release) reset();
    // After a tap Safari can still start following, a moment later.
    idle = setTimeout(reset, tap || !release ? FOLLOWS_AFTER_MS + 40 : RESET_AFTER_MS);
    if (tap) el.click();
  }

  // Clicks without a touch, from VoiceOver or a mouse.
  const click = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    reset();
    if (performance.now() > ignoreClicksUntil) buttonAt(e.clientX, e.clientY)?.click();
  };
  const elsewhere = (e: Event) => {
    if (!cover.contains(e.target as Node)) reset();
  };

  input.addEventListener("touchstart", start, { passive: true });
  input.addEventListener("touchmove", move, { passive: true });
  input.addEventListener("touchend", finish, { passive: false });
  input.addEventListener("touchcancel", finish, { passive: false });
  input.addEventListener("click", click);
  document.addEventListener("touchstart", elsewhere, { capture: true, passive: true });
  document.addEventListener("visibilitychange", drop);
  window.addEventListener("blur", drop);
  const resized = new ResizeObserver(fit);
  resized.observe(box);
  fit();

  return {
    fit,
    remove() {
      drop();
      resized.disconnect();
      document.removeEventListener("touchstart", elsewhere, { capture: true });
      document.removeEventListener("visibilitychange", drop);
      window.removeEventListener("blur", drop);
      cover.remove();
    },
  };
}
