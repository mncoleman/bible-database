"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useParams, usePathname } from "next/navigation";
import { ExternalLink } from "lucide-react";

const subscribe = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};

/** Highlights and scrolls to the verses named in the link (#v13, #v23-25). */
export function VerseTarget({ book, chapter, label, count }: { book: string; chapter: number; label: string; count: number }) {
  // Router moves between verses fire no hashchange, but they do update this.
  useParams();
  // Not ours when the reader window is open over this chapter with another one.
  const mine = usePathname() === `/read/${book}/${chapter}`;
  const marker = useRef<HTMLSpanElement>(null);
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  const m = mine ? /^#v(\d+)(?:-(\d+))?$/.exec(hash) : null;
  const start = m && Number(m[1]) >= 1 && Number(m[1]) <= count ? Number(m[1]) : 0;
  const end = start ? Math.min(Math.max(Number(m![2] ?? start), start), count) : 0;

  useEffect(() => {
    if (!start) return;
    const article = marker.current?.closest("article");
    const verses = Array.from({ length: end - start + 1 }, (_, i) => article?.querySelector(`[data-verse="${start + i}"]`));
    verses.forEach((el) => el?.setAttribute("data-selected", ""));
    verses[0]?.scrollIntoView({ block: "start" });
    return () => verses.forEach((el) => el?.removeAttribute("data-selected"));
  }, [start, end]);

  if (!start) return <span ref={marker} hidden />;
  return (
    <p className="text-sm text-muted-foreground">
      <span ref={marker} hidden />
      Selected: {label}:{end > start ? `${start}-${end}` : start}{" "}
      <a
        href={`https://dkcoleman.com/bible?ref=${book}.${chapter}.${start}`}
        target="_blank"
        rel="noopener noreferrer"
        data-reference=""
        className="ml-1 inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
      >
        View in cross referencer
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </p>
  );
}
