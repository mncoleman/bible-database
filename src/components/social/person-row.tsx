import { Progress } from "@/components/ui/progress";
import { PersonDialog } from "@/components/social/person-dialog";
import { day, lastRead, standing } from "@/lib/social/standing";
import type { Person } from "@/lib/social/types";
import { cn } from "@/lib/utils";

export function PersonRow({
  person: p,
  you = false,
  details = false,
  showPlan = details,
  action,
  below,
}: {
  person: Person;
  you?: boolean;
  /** Also show the plan's name and what they've read this week. */
  details?: boolean;
  showPlan?: boolean;
  action?: React.ReactNode;
  below?: React.ReactNode;
}) {
  const s = standing(p);
  const last = lastRead(p);
  return (
    <li className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium break-words">
            <PersonDialog person={p} you={you} />
            {you && <span className="font-normal text-muted-foreground"> (you)</span>}
          </p>
          {details && p.username && <p className="text-xs break-all text-muted-foreground">@{p.username}</p>}
          <p className="text-xs text-muted-foreground">
            {showPlan && p.plan ? `${p.plan}. ${last}` : last}
          </p>
        </div>
        <div className="flex shrink-0 items-start gap-1">
          <div className="text-right text-sm">
            <p className={cn("font-medium", s.tone ?? "text-muted-foreground")}>{s.text}</p>
            <p className="text-xs text-muted-foreground tabular-nums">{p.percent}% read</p>
          </div>
          {action}
        </div>
      </div>
      <Progress value={p.percent} className="h-1.5 bg-muted" aria-label={`${p.name}: ${p.percent}% read`} />
      {details && p.chapters && (
        <details className="relative z-10 text-sm">
          <summary className="w-fit cursor-pointer text-xs text-muted-foreground hover:text-foreground">
            Read this week
          </summary>
          {p.chapters.length ? (
            <ul className="mt-2 space-y-1">
              {p.chapters.map((c) => (
                <li key={c.date} className="flex gap-3">
                  <span className="w-14 shrink-0 text-muted-foreground">{day(c.date)}</span>
                  <span className="min-w-0">{c.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-muted-foreground">Nothing in the last seven days.</p>
          )}
        </details>
      )}
      {below}
    </li>
  );
}
