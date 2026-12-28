export const CARDS = [
  { id: "goal", name: "Daily goal" },
  { id: "completion", name: "Bible completion" },
  { id: "plan", name: "Today's plan reading" },
  { id: "friends", name: "Friends" },
  { id: "groups", name: "Groups" },
  { id: "readings", name: "Today's readings" },
  { id: "suggestions", name: "Suggested reading" },
  { id: "status", name: "Plan status" },
] as const;

export type CardId = (typeof CARDS)[number]["id"];
export type Dashboard = { order: CardId[]; hidden: CardId[] };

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
