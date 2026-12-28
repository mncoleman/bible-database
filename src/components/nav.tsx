"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckSquare,
  Flag,
  Library,
  LineChart,
  ListChecks,
  LogIn,
  MoreHorizontal,
  Moon,
  Settings,
  Sun,
  Users,
  UsersRound,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { AnimatedBibleLogo } from "@/components/bible/animated-bible-logo";
import { NotificationBell } from "@/components/social/notification-bell";
import { FeedbackButton } from "@/components/feedback-button";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useMe } from "@/hooks/use-me";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon };

const today: Item = { href: "/today", label: "Today", icon: BookOpen };
const plan: Item = { href: "/plan", label: "Plan", icon: ListChecks };
const books: Item = { href: "/books", label: "Books", icon: Library };
const checklist: Item = { href: "/checklist", label: "Checklist", icon: CheckSquare };
const calendar: Item = { href: "/calendar", label: "Calendar", icon: Calendar };
const progress: Item = { href: "/progress", label: "Progress", icon: BarChart3 };
const metrics: Item = { href: "/metrics", label: "Metrics", icon: LineChart };
const challenge: Item = { href: "/challenge", label: "Challenge", icon: Flag };
const friends: Item = { href: "/friends", label: "Friends", icon: UsersRound };
const resources: Item = { href: "/resources", label: "Resources", icon: BookOpen };
const settings: Item = { href: "/settings", label: "Settings", icon: Settings };
const users: Item = { href: "/settings/users", label: "Users", icon: Users };
const workflows: Item = { href: "/settings/workflows", label: "Workflows", icon: Workflow };
const signIn: Item = { href: "/login", label: "Sign in", icon: LogIn };

function itemsFor(signedIn: boolean, isAdmin: boolean) {
  if (!signedIn) {
    return {
      top: [resources, challenge, plan],
      topMore: [],
      bottom: [resources, challenge, plan, signIn],
      bottomMore: [],
    };
  }
  const rest = [friends, challenge, resources, settings, ...(isAdmin ? [users, workflows] : [])];
  return {
    top: [today, plan, books, checklist, calendar, progress],
    topMore: [metrics, ...rest],
    bottom: [today, plan, checklist, progress],
    bottomMore: [books, calendar, metrics, ...rest],
  };
}

export const PUBLIC = ["/resources", "/challenge", "/plan", "/read", "/login", "/request-account", "/sign-in", "/signup", "/invite"];

/** Nested admin pages have their own entries, so they don't light up Settings. */
function isActive(pathname: string, href: string) {
  if (href === "/resources" && pathname === "/") return true;
  if (href === "/settings") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}

function MoreMenu({
  items,
  side,
  children,
}: {
  items: Item[];
  side: "top" | "bottom";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        side={side}
        align="end"
        sideOffset={12}
        className="w-48 p-1"
      >
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg",
              "transition-[background,color] duration-200 ease-out",
              isActive(pathname, item.href)
                ? "bg-white/20 dark:bg-white/10 text-foreground font-medium"
                : "text-muted-foreground hover:text-foreground hover:bg-white/15 dark:hover:bg-white/8 active:opacity-60"
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        ))}
      </PopoverContent>
    </Popover>
  );
}

const bottomClass = (active: boolean) =>
  cn(
    "flex flex-1 max-w-20 flex-col items-center gap-0.5 py-1.5 rounded-lg",
    "transition-[color,opacity] duration-200 ease-out",
    active ? "text-foreground" : "text-muted-foreground active:opacity-60"
  );

function BottomNav({ items, more }: { items: Item[]; more: Item[] }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-0 right-0 z-50 lg:hidden print:hidden"
      style={{
        background: "var(--glass-bg)",
        backdropFilter: "blur(var(--glass-blur)) saturate(var(--glass-saturate))",
        WebkitBackdropFilter: "blur(var(--glass-blur)) saturate(var(--glass-saturate))",
        borderTop: "1px solid var(--glass-border)",
        boxShadow: "var(--glass-shadow-inset), 0 -2px 12px rgba(0,0,0,0.06)",
      }}
    >
      <div className="flex items-center justify-around h-14 px-2">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(pathname, item.href) ? "page" : undefined}
            className={bottomClass(isActive(pathname, item.href))}
          >
            <item.icon className="h-5 w-5" />
            <span className="text-[0.625rem] leading-tight">{item.label}</span>
          </Link>
        ))}
        {more.length > 0 && (
          <MoreMenu items={more} side="top">
            <button
              data-guide="more"
              aria-label="More navigation options"
              className={bottomClass(more.some((i) => isActive(pathname, i.href)))}
            >
              <MoreHorizontal className="h-5 w-5" />
              <span className="text-[0.625rem] leading-tight">More</span>
            </button>
          </MoreMenu>
        )}
      </div>
    </nav>
  );
}

const topClass = (active: boolean) =>
  cn(
    "flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg border border-transparent whitespace-nowrap transition-[background,box-shadow,color,border-color] duration-250 ease-out",
    active
      ? "text-foreground bg-[var(--glass-bg)] border-[var(--glass-border)] shadow-[var(--glass-shadow-inset),0_1px_4px_rgba(0,0,0,0.06)]"
      : "text-muted-foreground hover:text-foreground hover:bg-white/20 dark:hover:bg-white/10"
  );

export function Nav() {
  const pathname = usePathname();
  const { data: me } = useMe();
  // Until we know, assume from the page: the tracker is only shown to people
  // who are signed in.
  const onPublicPage =
    pathname === "/" || PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const signedIn = me === undefined ? !onPublicPage : !!me;
  const { top, topMore, bottom, bottomMore } = itemsFor(signedIn, me?.isAdmin ?? false);

  return (
    <>
      <header
        // Fixed, not sticky: iPhones pull a sticky header down with the page
        // when you swipe past the top.
        className="fixed inset-x-0 top-0 z-50 print:hidden"
        style={{
          background: "var(--glass-bg)",
          backdropFilter: "blur(var(--glass-blur)) saturate(var(--glass-saturate))",
          WebkitBackdropFilter: "blur(var(--glass-blur)) saturate(var(--glass-saturate))",
          borderBottom: "1px solid var(--glass-border)",
          boxShadow: "var(--glass-shadow-inset), 0 2px 12px rgba(0,0,0,0.06)",
        }}
      >
        <div className="container max-w-screen-xl px-4 mx-auto">
          {/* Equal side columns keep the links centered on the page, however
              wide the name and the buttons are. */}
          <div className="grid h-14 grid-cols-[1fr_auto] lg:grid-cols-[1fr_auto_1fr] items-center gap-2">
            <Link
              href={signedIn ? "/today" : "/"}
              className="flex min-w-0 items-center gap-2 font-semibold leading-tight justify-self-start"
            >
              <AnimatedBibleLogo className="h-7 w-7 shrink-0" />
              <span>Bible Tracker</span>
            </Link>

            <nav aria-label="Main" className="hidden lg:flex items-center gap-1">
              {top.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={topClass(active)}
                  >
                    <item.icon className="hidden h-4 w-4 xl:block" />
                    {item.label}
                  </Link>
                );
              })}
              {topMore.length > 0 && (
                <MoreMenu items={topMore} side="bottom">
                  <button data-guide="more" className={topClass(topMore.some((i) => isActive(pathname, i.href)))}>
                    <MoreHorizontal className="hidden h-4 w-4 xl:block" />
                    More
                  </button>
                </MoreMenu>
              )}
            </nav>

            <div className="col-start-3 flex items-center gap-1 justify-self-end">
              {me === null && pathname !== "/login" && (
                <Button asChild variant="outline" size="sm" className="hidden lg:inline-flex">
                  <Link href="/login">Sign in</Link>
                </Button>
              )}
              {me && <FeedbackButton />}
              {me && <NotificationBell />}
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>
      {/* Holds the header's place. */}
      <div aria-hidden className="h-[calc(3.5rem+1px)] print:hidden" />

      <BottomNav items={bottom} more={bottomMore} />
    </>
  );
}
