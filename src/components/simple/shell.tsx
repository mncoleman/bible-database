"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { AccountLink } from "@/components/account-link";
import { AnimatedBibleLogo } from "@/components/bible/animated-bible-logo";
import { Icon, type IconName } from "@/components/simple/icons";
import { Nav, PUBLIC, ahead, useTappedPath } from "@/components/nav";
import { useMe } from "@/hooks/use-me";
import { useLive } from "@/hooks/use-live";
import { useNotices } from "@/hooks/use-social";
import { rememberPage } from "@/lib/read/origin";
import { cn } from "@/lib/utils";

const TABS: { href: string; label: string; icon: IconName; also: string[] }[] = [
  { href: "/today", label: "Today", icon: "today", also: [] },
  { href: "/books", label: "Bible", icon: "bible", also: ["/read", "/checklist"] },
  { href: "/groups", label: "Friends", icon: "friends", also: ["/friends", "/invite"] },
  { href: "/metrics", label: "You", icon: "you", also: ["/plan", "/settings", "/resources", "/challenge", "/calendar"] },
];

/** Pages without a way back of their own. */
const BACK: Record<string, { href: string; label: string }> = {
  "/resources": { href: "/settings", label: "Settings" },
  "/challenge": { href: "/settings", label: "Settings" },
  "/settings/reading": { href: "/settings", label: "Settings" },
  "/calendar": { href: "/metrics", label: "You" },
  "/metrics/charts": { href: "/metrics", label: "You" },
  "/checklist": { href: "/books", label: "Bible" },
  "/plan/days": { href: "/plan", label: "Reading plan" },
};

const under = (pathname: string, p: string) => pathname === p || pathname.startsWith(`${p}/`);

/** Four places, always in the same spot: a bar on phones, a sidebar on computers. */
export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { path: shown, tap } = useTappedPath();
  const { data: me } = useMe();
  const onPublicPage = pathname === "/" || PUBLIC.some((p) => under(pathname, p));
  const signedIn = me === undefined ? !onPublicPage : !!me;
  const { data: notices = [] } = useNotices();
  useLive(!!me);
  // The reader's back button goes to the page before it.
  useEffect(() => {
    if (!pathname.startsWith("/read/")) rememberPage(pathname + window.location.search);
  }, [pathname]);
  const waiting = notices.some((n) => n.kind === "request");
  // A chapter has its own bar.
  const reading = /^\/read\/./.test(pathname);

  // The four main screens carry the name; the ones inside them have a way back.
  const home = TABS.some((t) => t.href === pathname);

  if (!signedIn) {
    return (
      <>
        <Nav />
        <main className="container mx-auto max-w-screen-xl px-4 py-6 pb-20 lg:pb-6">{children}</main>
      </>
    );
  }

  const links = TABS.map((t) => {
    const on = [t.href, ...t.also].some((p) => under(shown, p));
    return { ...t, on, dot: t.href === "/groups" && waiting };
  });
  const dot = <span className="absolute -top-[3px] -right-[5px] block h-[10px] w-[10px] rounded-full bg-destructive ring-2 ring-card" />;

  return (
    <>
      <nav aria-label="Main" className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col gap-1 border-r border-border bg-(--glass-bg) px-4 backdrop-blur-xl py-7 lg:flex print:hidden">
        <Link href="/today" className="mb-6 flex items-center gap-2.5 px-3 text-lg font-semibold tracking-tight">
          <AnimatedBibleLogo className="h-9 w-9 shrink-0" />
          Bible Tracker
        </Link>
        {links.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            prefetch={ahead(t.href)}
            onNavigate={() => tap(t.href)}
            aria-current={t.on ? "page" : undefined}
            className={cn("flex h-12 items-center gap-3 rounded-lg px-3 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50", t.on ? "bg-foreground/8 font-semibold" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground")}
          >
            <span className="relative">
              <Icon name={t.icon} className="block h-6 w-6" />
              {t.dot && dot}
            </span>
            {t.label}
          </Link>
        ))}
      </nav>

      <main className={cn("relative px-5 pt-[max(0.5rem,env(safe-area-inset-top))] lg:ml-60 lg:px-10 lg:pt-8", pathname.startsWith("/settings/") && "pt-5", reading ? "pb-32" : "pb-28 lg:pb-16")}>
        {/* On every page but a chapter, which has its own bar. */}
        {me && !reading && (
          <div className="pointer-events-none absolute inset-x-5 top-[max(0.5rem,env(safe-area-inset-top))] z-20 mx-auto flex h-14 max-w-xl items-center justify-end lg:inset-x-auto lg:top-6 lg:right-8">
            <span className="pointer-events-auto">
              <AccountLink me={me} />
            </span>
          </div>
        )}
        {home && (
          <Link href="/today" className="mx-auto flex h-14 w-full max-w-xl items-center gap-2 font-semibold tracking-tight lg:hidden">
            <AnimatedBibleLogo className="h-8 w-8 shrink-0" />
            Bible Tracker
          </Link>
        )}
        {BACK[pathname] && (
          <Link href={BACK[pathname].href} className="-ml-1.5 mb-1 inline-flex h-11 items-center gap-0.5 pr-3">
            <ChevronLeft className="h-5 w-5" />
            {BACK[pathname].label}
          </Link>
        )}
        {children}
      </main>

      {!reading && (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-(--glass-bg) backdrop-blur-xl after:absolute after:inset-x-0 after:top-full after:h-40 after:bg-background pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
        >
          <div className="mx-auto flex h-17 max-w-xl px-2">
            {links.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                prefetch={ahead(t.href)}
                onNavigate={() => tap(t.href)}
                aria-current={t.on ? "page" : undefined}
                className={cn("flex flex-1 flex-col items-center justify-center gap-1 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", t.on ? "text-foreground" : "text-muted-foreground")}
              >
                <span className="relative">
                  <Icon name={t.icon} className="block h-6.5 w-6.5" />
                  {t.dot && dot}
                </span>
                <span className={cn("text-xs leading-none", t.on && "font-semibold")}>{t.label}</span>
                {t.dot && <span className="sr-only">, friend request waiting</span>}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}
