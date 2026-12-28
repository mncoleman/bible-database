"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * On desktop, opens chapter links in a window over the current page (see
 * app/@modal). Everywhere else, and for links marked data-full-page, they stay
 * ordinary links to the full page.
 */
export function ReaderLinks() {
  const router = useRouter();
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="/read/"]');
      if (!link || "fullPage" in link.dataset || !window.matchMedia("(min-width: 1024px)").matches) return;
      e.preventDefault();
      const href = link.getAttribute("href")!;
      // Moving around inside the window replaces the entry, so closing it goes
      // back to the page underneath in one step.
      if (link.closest("[data-reader-dialog]")) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [router]);
  return null;
}
