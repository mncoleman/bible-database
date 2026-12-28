/** The signed-in menu. Each section opens on its first page, and the rest are
 *  tabs under the header. Pages slide in this order too. */
export const SECTIONS = [
  {
    label: "Read",
    pages: [
      { href: "/today", label: "Today" },
      { href: "/books", label: "Books" },
      { href: "/calendar", label: "Calendar" },
      { href: "/checklist", label: "Checklist" },
    ],
  },
  {
    label: "Plan",
    pages: [
      { href: "/plan", label: "Reading plan" },
      { href: "/challenge", label: "Challenge" },
      { href: "/resources", label: "Resources" },
    ],
  },
  {
    label: "Metrics",
    pages: [
      { href: "/metrics", label: "Metrics" },
    ],
  },
  {
    label: "Groups",
    pages: [
      { href: "/groups", label: "Groups" },
      { href: "/friends", label: "Friends" },
    ],
  },
  {
    label: "Settings",
    pages: [
      { href: "/settings", label: "Settings" },
      { href: "/settings/users", label: "Users", admin: true },
      { href: "/settings/plans", label: "Plans", admin: true },
      { href: "/settings/workflows", label: "Workflows", admin: true },
      { href: "/settings/feedback", label: "Feedback" },
    ],
  },
] satisfies { label: string; pages: { href: string; label: string; admin?: boolean }[] }[];

const NAV_ROUTES = SECTIONS.flatMap((s) => s.pages.map((p) => p.href));

/** The section and tab a page belongs to. A chapter is part of Read but has no tab. */
export function placeOf(pathname: string): { section?: string; href?: string } {
  if (pathname === "/read" || pathname.startsWith("/read/")) return { section: "Read" };
  const at = pathname === "/" ? "/resources" : pathname;
  const href = NAV_ROUTES.filter((r) => at === r || at.startsWith(`${r}/`)).sort((a, b) => b.length - a.length)[0];
  return { href, section: SECTIONS.find((s) => s.pages.some((p) => p.href === href))?.label };
}

/** The signed-out menu. "/" shows the resources page. */
const GUEST_ORDER: Record<string, number> = {
  "/": 0,
  "/resources": 0,
  "/challenge": 1,
  "/plan": 2,
};

/** Routes accessible via swipe on mobile (bottom nav pages, signed in) */
export const SWIPE_ROUTES = ["/today", "/checklist", "/metrics"] as const;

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
