export const CARDS = [
  { id: "goal", name: "Daily goal" },
  { id: "completion", name: "Bible completion" },
  { id: "groups", name: "Groups" },
  { id: "plan", name: "Today's plan reading" },
  { id: "friends", name: "Friends" },
  { id: "readings", name: "Today's readings" },
  { id: "suggestions", name: "Suggested reading" },
  { id: "status", name: "Plan status" },
] as const;

export type CardId = (typeof CARDS)[number]["id"];
export type Dashboard = { order: CardId[]; hidden: CardId[] };

const isBar = (id: CardId) => id === "goal" || id === "completion";

/** Neighboring progress bars go in one card, and that card shares a row with
 *  Groups when the two are next to each other. */
export function dashboardRows({ order, hidden }: Dashboard): CardId[][][] {
  const blocks: CardId[][] = [];
  for (const id of order.filter((x) => !hidden.includes(x))) {
    const last = blocks.at(-1);
    if (last && isBar(id) && isBar(last[0])) last.push(id);
    else blocks.push([id]);
  }
  const rows: CardId[][][] = [];
  for (const block of blocks) {
    const last = rows.at(-1);
    const pair = last?.length === 1 && [last[0], block];
    if (pair && pair.some((b) => isBar(b[0])) && pair.some((b) => b[0] === "groups")) last.push(block);
    else rows.push([block]);
  }
  return rows;
}

/** Cleans saved or posted input. Cards added to the app later show up in
 *  their usual place. */
export function parseDashboard(v: unknown): Dashboard {
  const o = (v && typeof v === "object" ? v : {}) as { order?: unknown; hidden?: unknown };
  const known = (x: unknown) =>
    Array.isArray(x) ? CARDS.map((c) => c.id).filter((id) => x.includes(id)) : [];
  const saved = Array.isArray(o.order) ? [...new Set(o.order)] : [];
  const order = saved.filter((id): id is CardId => CARDS.some((c) => c.id === id));
  CARDS.forEach((c, i) => {
    if (!order.includes(c.id)) order.splice(i, 0, c.id);
  });
  return { order, hidden: known(o.hidden) };
}
