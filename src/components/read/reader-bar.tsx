"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { bigButton } from "@/components/simple/classes";
import { useMe } from "@/hooks/use-me";
import { useReading } from "@/hooks/use-reading";
import { CHAPTERS, chapterPath, runText } from "@/lib/plan/plan";
import { cn } from "@/lib/utils";

const step =
  "flex h-13 w-13 shrink-0 items-center justify-center rounded-lg text-primary outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-muted";

/** Finish a chapter and move on, without going back to a list. */
export function ReaderBar({ at }: { at: number }) {
  const router = useRouter();
  const { data: me } = useMe();
  const r = useReading(!!me);
  const name = (x: number) => runText({ a: x, z: x });
  const mine = r.chapters.includes(at);
  const read = r.read.has(at);
  // Inside today's reading, on to whatever of it is left.
  const spot = r.chapters.indexOf(at);
  const rest = [...r.chapters.slice(spot + 1), ...r.chapters.slice(0, Math.max(0, spot))].filter((x) => !r.read.has(x));
  const onward = mine ? rest[0] : at + 1 < CHAPTERS.length ? at + 1 : undefined;
  const to = onward === undefined ? "/today" : chapterPath(onward);
  const nextLabel = onward === undefined ? "Finish" : `Next: ${name(onward)}`;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-(--glass-bg) backdrop-blur-xl after:absolute after:inset-x-0 after:top-full after:h-40 after:bg-background pb-[env(safe-area-inset-bottom)] lg:left-60 print:hidden">
      <div className="mx-auto flex h-19 max-w-xl items-center gap-2 px-3">
        {at > 0 ? (
          <Link href={chapterPath(at - 1)} aria-label={`Previous, ${name(at - 1)}`} className={step}><ChevronLeft className="h-5 w-5" /></Link>
        ) : (
          <span className="w-13 shrink-0" />
        )}
        {me && !r.loading ? (
          read ? (
            <Link href={to} className={cn(bigButton, "min-w-0 flex-1 bg-muted px-4 text-primary")}>
              <span className="truncate">{nextLabel}</span>
            </Link>
          ) : (
            <button
              type="button"
              className={cn(bigButton, "min-w-0 flex-1 px-4")}
              onClick={() => r.toggleChapter(at) && router.push(to)}
            >
              <Check aria-hidden className="h-5 w-5" strokeWidth={2.5} />
              Mark as read
            </button>
          )
        ) : (
          <span className="flex-1" />
        )}
        {at + 1 < CHAPTERS.length ? (
          <Link href={chapterPath(at + 1)} aria-label={`Next, ${name(at + 1)}`} className={step}><ChevronRight className="h-5 w-5" /></Link>
        ) : (
          <span className="w-13 shrink-0" />
        )}
      </div>
    </div>
  );
}
