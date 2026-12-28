import { count, fromIso, shortDate } from "@/lib/plan/plan";
import type { Person } from "@/lib/social/types";

export const day = (iso: string) => shortDate(fromIso(iso)!);

export function standing(p: Person): { text: string; tone?: string } {
  const good = "text-green-700 dark:text-green-400";
  switch (p.state) {
    case "on-track":
      return { text: "On track", tone: good };
    case "ahead":
      return { text: `${count(p.days, "day")} ahead`, tone: good };
    case "behind":
      return { text: `${count(p.days, "day")} behind`, tone: "text-red-700 dark:text-red-400" };
    case "finished":
      return { text: "Finished", tone: good };
    case "not-started":
      return { text: `Starts ${day(p.starts!)}` };
    case "ended":
      return { text: "Plan ended" };
    default:
      return { text: "No plan" };
  }
}

export const lastRead = (p: Person) =>
  p.readToday ? "Read today" : p.lastRead ? `Last read ${day(p.lastRead)}` : "Nothing logged yet";
