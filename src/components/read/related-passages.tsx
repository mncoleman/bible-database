"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatRef, parseTarget, readHref, type Ref } from "@/lib/read/books";

/** Cross-references for one verse. The texts load when the list is opened. */
export function RelatedPassages({ targets, translation }: { targets: string[]; translation: string }) {
  const [open, setOpen] = useState(false);
  const refs = targets
    .map((target) => ({ target, ref: parseTarget(target) }))
    .filter((r): r is { target: string; ref: Ref } => r.ref !== null);
  const { data, isLoading } = useQuery({
    queryKey: ["passages", translation, targets],
    queryFn: async () => {
      const res = await fetch(`/api/bible/passages?t=${translation}&refs=${targets.join(",")}`);
      if (!res.ok) throw new Error(String(res.status));
      return (await res.json()).texts as Record<string, string>;
    },
    enabled: open,
    staleTime: Infinity,
  });

  if (refs.length === 0) return null;
  return (
    <details className="mt-1 text-xs" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="w-fit cursor-pointer select-none py-0.5 text-muted-foreground hover:text-foreground">
        Related passages ({refs.length})
      </summary>
      {/* Long chapters have over a thousand of these. */}
      {open && <ul className="mt-2 space-y-2 border-l pl-3 text-[0.8125rem] leading-snug">
        {refs.map(({ target, ref }) => (
          <li key={target}>
            <a href={readHref(ref)} className="font-medium underline underline-offset-2 hover:no-underline">
              {formatRef(ref)}
            </a>{" "}
            <span className="text-muted-foreground">{data?.[target] ?? (isLoading ? "Loading…" : "")}</span>
          </li>
        ))}
      </ul>}
    </details>
  );
}
