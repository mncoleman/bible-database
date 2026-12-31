export const CARDS = [
  { id: "goal", name: "Daily" },
  { id: "completion", name: "Bible" },
  { id: "plan", name: "Today's reading" },
  { id: "checklist", name: "Chapter checklist" },
  { id: "status", name: "Plan status" },
  { id: "groups", name: "Groups" },
  { id: "friends", name: "Friends" },
  { id: "readings", name: "Logged today" },
  { id: "suggestions", name: "Suggested reading" },
  { id: "shortcuts", name: "Shortcuts" },
] as const;

export type CardId = (typeof CARDS)[number]["id"];
export type Dashboard = {
  order: CardId[];
  hidden: CardId[];
  /** The verse counts under the meters are turned off. */
  noCounts?: boolean;
  /** The last seven days are shown under the name. */
  week?: boolean;
};

const isMeter = (id: CardId) => id === "goal" || id === "completion";

/** The cards to show, in order, with neighboring meters sharing one. */
export function dashboardBlocks({ order, hidden }: Dashboard): CardId[][] {
  const blocks: CardId[][] = [];
  for (const id of order.filter((x) => !hidden.includes(x))) {
    const last = blocks.at(-1);
    if (last && isMeter(id) && isMeter(last[0])) last.push(id);
    else blocks.push([id]);
  }
  return blocks;
}

/** Cleans saved or posted input. Cards added to the app later show up in
 *  their usual place. */
export function parseDashboard(v: unknown): Dashboard {
  const o = (v && typeof v === "object" ? v : {}) as { order?: unknown; hidden?: unknown; noCounts?: unknown; week?: unknown };
  const known = (x: unknown) =>
    Array.isArray(x) ? CARDS.map((c) => c.id).filter((id) => x.includes(id)) : [];
  const saved = Array.isArray(o.order) ? [...new Set(o.order)] : [];
  const order = saved.filter((id): id is CardId => CARDS.some((c) => c.id === id));
  CARDS.forEach((c, i) => {
    if (!order.includes(c.id)) order.splice(i, 0, c.id);
  });
  return { order, hidden: known(o.hidden), ...(o.noCounts === true && { noCounts: true }), ...(o.week === true && { week: true }) };
}
