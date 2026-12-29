"use client";

import { useEffect } from "react";

/** Plays an icon's movement each time its button or link is hovered, tapped or
 *  reached with the keyboard. One listener for the whole app, so it also starts
 *  over on something that's already hovered or open. */
export function IconMotion() {
  useEffect(() => {
    const play = (target: EventTarget | null) => {
      const host = target instanceof Element ? target.closest("a, button") : null;
      for (const icon of host?.querySelectorAll<SVGElement>("svg[data-icon]") ?? []) {
        delete icon.dataset.play;
        // Read, so the browser notices it stopped before it starts again.
        icon.getBoundingClientRect();
        icon.dataset.play = "";
      }
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !(e.target instanceof Element)) return;
      const host = e.target.closest("a, button");
      // Moving around inside the same button isn't a new hover.
      if (host && !(e.relatedTarget instanceof Node && host.contains(e.relatedTarget))) play(host);
    };
    const down = (e: PointerEvent) => play(e.target);
    const focus = (e: FocusEvent) => e.target instanceof Element && e.target.matches(":focus-visible") && play(e.target);
    document.addEventListener("pointerover", over, { passive: true });
    document.addEventListener("pointerdown", down, { passive: true });
    document.addEventListener("focusin", focus);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("focusin", focus);
    };
  }, []);
  return null;
}
