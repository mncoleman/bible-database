import { Avatar, CheckCircle, Row } from "@/components/simple/ui";
import { count } from "@/lib/plan/plan";
import { standing } from "@/lib/social/standing";
import type { Person } from "@/lib/social/types";

/** Short enough for a list, and never a red mark against someone. */
export const standingText = (p: Person) => (p.state === "behind" ? `${count(p.days, "day")} behind` : standing(p).text);

/** A check means they've read today. */
export const PersonRow = ({ person: p, you, onOpen }: { person: Person; you?: boolean; onOpen: () => void }) => (
  <Row
    lead={<Avatar name={p.name} />}
    label={you ? `${p.name} (you)` : p.name}
    note={standingText(p)}
    onClick={onOpen}
    trail={p.readToday ? <><CheckCircle on /><span className="sr-only">Read today</span></> : null}
  />
);

/** Whoever has read today first. */
export const byToday = (people: Person[]) => [...people].sort((a, b) => Number(b.readToday) - Number(a.readToday));
