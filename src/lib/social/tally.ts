import type { Person } from "@/lib/social/types";

export const tally = (people: Person[]) => ({
  members: people.length,
  following: people.filter((p) => p.state === "on-track" || p.state === "ahead" || p.state === "behind").length,
  onTrack: people.filter((p) => p.state === "on-track" || p.state === "ahead").length,
  readToday: people.filter((p) => p.readToday).length,
});
