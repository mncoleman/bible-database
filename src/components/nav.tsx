"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import {
  BookOpen,
  Flag,
  Library,
  LineChart,
  ListChecks,
  LogIn,
  Moon,
  Settings,
  Sun,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { AnimatedBibleLogo } from "@/components/bible/animated-bible-logo";
import { AccountLink } from "@/components/account-link";
import { NotificationBell } from "@/components/social/notification-bell";
import { FeedbackButton } from "@/components/feedback-button";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { SECTIONS, placeOf } from "@/lib/nav-order";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon; active: boolean };

const ICONS: Record<(typeof SECTIONS)[number]["label"], LucideIcon> = {
  Read: BookOpen,
  Plan: ListChecks,
  Metrics: LineChart,
  Groups: UsersRound,
  Settings,
};

function itemsFor(signedIn: boolean, pathname: string): Item[] {
  const here = placeOf(pathname);
  if (signedIn) {
    return SECTIONS.map((s) => ({
      href: s.pages[0].href,
      label: s.label,
      icon: ICONS[s.label],
      active: s.label === here.section,
    }));
  }
  return [
    { href: "/resources", label: "Resources", icon: Library },
    { href: "/challenge", label: "Status", icon: Flag },
    { href: "/plan", label: "Plan", icon: ListChecks },
  ].map((x) => ({ ...x, active: x.href === here.href }));
}

export const PUBLIC = ["/resources", "/challenge", "/plan", "/read", "/login", "/request-account", "/sign-in", "/signup", "/invite"];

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

/** The page to show as open: the one just tapped, before it has arrived. */
export function useTappedPath() {
  const pathname = usePathname();
  const [tapped, setTapped] = useState<{ to: string; from: string } | null>(null);
  // It arrived, or they went somewhere else.
  if (tapped && tapped.from !== pathname) setTapped(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return {
    path: tapped?.from === pathname ? tapped.to : pathname,
    tap: (to: string) => {
      setTapped({ to, from: pathname });
      // If it never comes, the menu goes back to the page that's really open.
      // Not null: React has already seen null while preparing the page that
      // never came, and would skip it as no change.
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setTapped({ to: "", from: "" }), 8000);
    },
  };
}

/** Menu pages are fetched ahead, so a tap opens them without waiting. They hold
 *  no data of their own. The admin's pages do, and must be fresh. */
export const ahead = (href: string) => (href.startsWith("/settings/") ? undefined : true);

const bottomClass = (active: boolean) =>
  cn(
    "flex flex-1 max-w-20 flex-col items-center gap-0.5 py-1.5 rounded-lg",
    "transition-[color,opacity] duration-200 ease-out",
    active ? "text-foreground" : "text-muted-foreground active:opacity-60"
  );

function BottomNav({ items, tap }: { items: Item[]; tap: (to: string) => void }) {
  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-0 right-0 z-50 after:absolute after:inset-x-0 after:top-full after:h-40 after:bg-background lg:hidden print:hidden"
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
            prefetch={ahead(item.href)}
            onNavigate={() => tap(item.href)}
            data-guide={`nav-${item.label.toLowerCase()}`}
            aria-current={item.active ? "true" : undefined}
            className={bottomClass(item.active)}
          >
            <item.icon className="h-5 w-5" />
            <span className="text-[0.625rem] leading-tight">{item.label}</span>
          </Link>
        ))}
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

/** The pages inside the current section. */
function SectionTabs({ pathname, isAdmin, tap }: { pathname: string; isAdmin: boolean; tap: (to: string) => void }) {
  const here = placeOf(pathname);
  const section = SECTIONS.find((s) => s.label === here.section);
  const pages = section?.pages.filter((p) => isAdmin || !("admin" in p)) ?? [];
  if (!here.href || pages.length < 2) return null;
  return (
    <nav aria-label={section!.label} className="border-b border-foreground/10 print:hidden">
      <div className="container mx-auto flex max-w-screen-xl px-2 lg:justify-center lg:gap-2">
        {pages.map((p) => {
          const active = p.href === here.href;
          return (
            <Link
              key={p.href}
              href={p.href}
              prefetch={ahead(p.href)}
              onNavigate={() => tap(p.href)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex-1 px-1 py-3 text-center text-sm whitespace-nowrap transition-colors lg:flex-none lg:px-4",
                "after:absolute after:inset-x-1 after:-bottom-px lg:after:inset-x-2 after:h-0.5 after:rounded-full",
                active
                  ? "font-medium text-foreground after:bg-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {p.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function Nav() {
  const { path: pathname, tap } = useTappedPath();
  const { data: me } = useMe();
  // Until we know, assume from the page: the tracker is only shown to people
  // who are signed in.
  const onPublicPage =
    pathname === "/" || PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const signedIn = me === undefined ? !onPublicPage : !!me;
  const items = itemsFor(signedIn, pathname);

  return (
    <>
      <header
        // Fixed, not sticky: iPhones pull a sticky header down with the page
        // when you swipe past the top.
        // The part above it covers the page behind the address bar when that
        // floats over the page, as in the browser other iPhone apps open.
        className="fixed inset-x-0 top-0 z-50 before:absolute before:inset-x-0 before:bottom-full before:h-40 before:bg-background print:hidden"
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
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={ahead(item.href)}
                  onNavigate={() => tap(item.href)}
                  data-guide={`nav-${item.label.toLowerCase()}`}
                  aria-current={item.active ? "true" : undefined}
                  className={topClass(item.active)}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              ))}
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
              {me && <AccountLink me={me} />}
            </div>
          </div>
        </div>
      </header>
      {/* Holds the header's place. */}
      <div aria-hidden className="h-[calc(3.5rem+1px)] print:hidden" />

      {signedIn && <SectionTabs pathname={pathname} isAdmin={me?.isAdmin ?? false} tap={tap} />}

      <BottomNav
        tap={tap}
        items={signedIn ? items : [...items, { href: "/login", label: "Sign in", icon: LogIn, active: pathname === "/login" }]}
      />
    </>
  );
}
