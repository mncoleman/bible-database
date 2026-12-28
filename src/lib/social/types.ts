import type { ReadingStatus } from "@/lib/plan/status";

export type Person = ReadingStatus & {
  id: string;
  name: string;
  readToday: boolean;
  /** What they read on each of the last seven days, if they share it. */
  chapters: { date: string; text: string }[] | null;
};

export type GroupSummary = {
  id: string;
  name: string;
  isChallenge: boolean;
  members: number;
  following: number;
  onTrack: number;
  readToday: number;
};

export type Notice = {
  id: string;
  kind: "request" | "accepted" | "joined";
  name: string;
  group: { id: string; name: string } | null;
  at: string;
  isNew: boolean;
};

export type Social = {
  profile: { name: string | null; suggestedName: string; findable: boolean; shareChapters: boolean };
  friends: Person[];
  requests: { id: string; name: string }[];
  sent: { id: string; name: string }[];
  groups: GroupSummary[];
  /** The challenge group, when this person could join and hasn't. */
  challenge: { id: string; name: string; confirmTelegram: boolean } | null;
};

export type GroupDetail = GroupSummary & {
  people: Person[];
  me: string;
  isOwner: boolean;
  canRemove: boolean;
  /** Only for the owner. */
  inviteToken: string | null;
};

export type InvitePreview =
  | { kind: "friend"; name: string; already: boolean }
  | { kind: "group"; name: string; members: number; already: boolean; id: string };
