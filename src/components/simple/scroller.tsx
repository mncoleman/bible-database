"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ID = "scroller";

/** Back to the top, wherever the page scrolls. */
export function scrollToTop(behavior: ScrollBehavior = "auto") {
  document.getElementById(ID)?.scrollTo({ top: 0, behavior });
  window.scrollTo({ top: 0, behavior });
}

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Scrolls the page inside the screen on phones, instead of the whole document.
 *  iOS 26 floats its toolbar over the document and draws nothing fixed below it,
 *  so a scrolling document shows through under the bottom bar. On computers the
 *  document scrolls as usual. */
export function Scroller({ className, children }: { className?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const el = useRef<HTMLDivElement>(null);
  const kept = useRef(new Map<string, number>());
  const back = useRef(false);
  const shown = useRef(pathname);

  useEffect(() => {
    const onBack = () => {
      back.current = true;
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  // The browser and the router only look after the document's own scrolling.
  useBeforePaint(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    const to = back.current ? (kept.current.get(pathname) ?? 0) : 0;
    back.current = false;
    if (to || !window.location.hash) el.current?.scrollTo(0, to);
  }, [pathname]);

  return (
    <div
      ref={el}
      id={ID}
      onScroll={(e) => {
        if (e.target === e.currentTarget) kept.current.set(shown.current, e.currentTarget.scrollTop);
      }}
      className={cn("max-lg:fixed max-lg:inset-0 max-lg:overflow-x-hidden max-lg:overflow-y-auto max-lg:overscroll-y-contain print:static print:overflow-visible", className)}
    >
      {children}
    </div>
  );
}
