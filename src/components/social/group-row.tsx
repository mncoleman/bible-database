import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { count } from "@/lib/plan/plan";
import type { GroupSummary } from "@/lib/social/types";

export const groupStats = (g: GroupSummary) =>
  [
    count(g.members, "member"),
    g.following ? `${g.onTrack} of ${g.following} on track` : "",
    `${g.readToday} read today`,
  ]
    .filter(Boolean)
    .join(", ");

export function GroupRow({ group: g }: { group: GroupSummary }) {
  return (
    <li>
      <Link
        href={`/groups/${g.id}`}
        className="relative z-10 -mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-foreground/5"
      >
        <span className="min-w-0">
          <span className="block font-medium break-words">{g.name}</span>
          <span className="block text-xs text-muted-foreground">{groupStats(g)}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}
