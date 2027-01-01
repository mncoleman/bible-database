import { Check } from "lucide-react";
import { Avatar, Row } from "@/components/simple/ui";
import { count } from "@/lib/plan/plan";
import { standing } from "@/lib/social/standing";
import type { Person } from "@/lib/social/types";

/** Short enough for a list, and never a red mark against someone. */
export const standingText = (p: Person) => (p.state === "behind" ? `${count(p.days, "day")} behind` : standing(p).text);

export const PersonRow = ({ person: p, you, onOpen }: { person: Person; you?: boolean; onOpen: () => void }) => (
  <Row
    lead={<Avatar id={p.id} name={p.name} />}
    label={you ? `${p.name} (you)` : p.name}
    note={standingText(p)}
    onClick={onOpen}
    trail={p.readToday ? (
      <span className="flex shrink-0 items-center gap-1 text-sm font-medium whitespace-nowrap text-success-text">
        <Check aria-hidden className="h-4 w-4" strokeWidth={2.5} /> Read today
      </span>
    ) : null}
  />
);

/** Whoever has read today first. */
export const byToday = (people: Person[]) => [...people].sort((a, b) => Number(b.readToday) - Number(a.readToday));
