"use client";

import { CheckCircle } from "@/components/simple/ui";
import type { useReading } from "@/hooks/use-reading";
import { useTeo } from "@/hooks/use-teo";
import { runText } from "@/lib/plan/plan";
import { cn } from "@/lib/utils";

/** The day's chapters in a list. Tapping one checks it off. */
export function ChapterChecklist({ r }: { r: ReturnType<typeof useReading> }) {
  const teo = useTeo();
  return (
    <ul className="divide-y divide-border">
      {r.chapters.map((x) => {
        const name = runText({ a: x, z: x });
        const on = r.read.has(x);
        return (
          <li key={x}>
            <button
              type="button"
              role="checkbox"
              aria-checked={on}
              aria-label={`${name} read`}
              onClick={() => r.toggleChapter(x)}
              className="flex min-h-16 w-full items-center gap-4 px-5 text-left outline-none focus-visible:bg-muted active:bg-muted"
            >
              <CheckCircle on={on} />
              <span className="min-w-0 flex-1 text-lg font-medium">{name}</span>
              {(on || !teo) && <span className={cn("shrink-0 text-sm text-muted-foreground", name.length > 12 ? "max-[430px]:hidden" : "max-[360px]:hidden")}>{on ? "Read" : "Tap when read"}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
