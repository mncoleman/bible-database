import type { ReadingStatus } from "@/lib/plan/status";

export type Person = ReadingStatus & {
  id: string;
  name: string;
  username: string | null;
  /** Their Telegram username, if they show it. */
  telegram: string | null;
  readToday: boolean;
  /** What they read on each of the last seven days, if they share it. */
  chapters: { date: string; text: string }[] | null;
};

/** Someone in a list, without their progress. */
export type Named = { id: string; name: string; username: string | null };

/** Someone in the people list, and how they're connected to whoever looks. */
export type Listed = Named & { link: "friend" | "sent" | "received" | null };
export type PeoplePage = { people: Listed[]; next: number | null };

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
  kind: "request" | "accepted" | "joined" | "reply";
  /** The feedback's id for a reply, otherwise the person's name. */
  name: string;
  group: { id: string; name: string } | null;
  at: string;
  isNew: boolean;
};

export type Social = {
  profile: {
    name: string | null;
    suggestedName: string;
    username: string | null;
    findable: boolean;
    shareChapters: boolean;
    showTelegram: boolean;
    /** Has a Telegram username to show. Many people have none. */
    hasTelegram: boolean;
  };
  friends: Person[];
  requests: Named[];
  sent: Named[];
  groups: GroupSummary[];
  /** The challenge group, until they join it. */
  challenge: { id: string; name: string } | null;
};

export type GroupDetail = GroupSummary & {
  people: Person[];
  /** How I'm connected to the others, by id. Missing means not at all. */
  links: Record<string, "friend" | "sent" | "received">;
  me: string;
  isOwner: boolean;
  canRemove: boolean;
  /** Only for the owner. */
  inviteToken: string | null;
};

export type InvitePreview =
  | { kind: "friend"; name: string; already: boolean }
  | { kind: "group"; name: string; members: number; already: boolean; id: string };
