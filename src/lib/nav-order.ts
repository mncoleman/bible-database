// Both lists follow the order of the menu in nav.tsx, so pages slide the same
// way the highlighted item moves.
export const NAV_ROUTES = [
  "/today",
  "/plan",
  "/books",
  "/checklist",
  "/calendar",
  "/progress",
  "/metrics",
  "/friends",
  "/challenge",
  "/resources",
  "/settings",
] as const;

/** The signed-out menu. "/" shows the resources page. */
const GUEST_ORDER: Record<string, number> = {
  "/": 0,
  "/resources": 0,
  "/challenge": 1,
  "/plan": 2,
};

/** Routes accessible via swipe on mobile (bottom nav pages, signed in) */
export const SWIPE_ROUTES = ["/today", "/checklist", "/progress"] as const;

const NAV_ORDER: Record<string, number> = Object.fromEntries(
  NAV_ROUTES.map((route, i) => [route, i])
);

const SWIPE_ORDER: Record<string, number> = Object.fromEntries(
  SWIPE_ROUTES.map((route, i) => [route, i])
);

function matchIndex(pathname: string, order: Record<string, number>): number | null {
  if (order[pathname] !== undefined) return order[pathname];
  const firstSegment = "/" + pathname.split("/").filter(Boolean)[0];
  return order[firstSegment] ?? null;
}

export function getNavIndex(pathname: string, signedIn: boolean): number | null {
  return matchIndex(pathname, signedIn ? NAV_ORDER : GUEST_ORDER);
}

export function getSwipeIndex(pathname: string): number | null {
  return matchIndex(pathname, SWIPE_ORDER);
}
