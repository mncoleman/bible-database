"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { AccountLink, AccountPicture } from "@/components/account-link";
import { FeedbackButton } from "@/components/feedback-button";
import { AnimatedBibleLogo } from "@/components/bible/animated-bible-logo";
import { Icon, type IconName } from "@/components/simple/icons";
import { Scroller } from "@/components/simple/scroller";
import { textButton } from "@/components/simple/classes";
import { useMe } from "@/hooks/use-me";
import { FRONT, PUBLIC } from "@/lib/public-pages";
import { useReadingPreferences } from "@/hooks/use-reading-preferences";
import { useTeo } from "@/hooks/use-teo";
import { useFreshPlan } from "@/hooks/use-reading-plan";
import { useToday } from "@/hooks/use-today";
import { useLive } from "@/hooks/use-live";
import { useNotices, useSocial } from "@/hooks/use-social";
import { cn } from "@/lib/utils";

const TABS: { href: string; label: string; icon: IconName; also: string[] }[] = [
  { href: "/today", label: "Today", icon: "today", also: [] },
  { href: "/books", label: "Bible", icon: "bible", also: ["/read"] },
  { href: "/groups", label: "Groups", icon: "friends", also: ["/friends", "/invite"] },
  { href: "/metrics", label: "You", icon: "you", also: ["/plan", "/settings", "/resources", "/challenge"] },
];

const under = (pathname: string, p: string) => pathname === p || pathname.startsWith(`${p}/`);

/** The page to show as open: the one just tapped, before it has arrived. */
function useTappedPath() {
  const pathname = usePathname();
  const [tapped, setTapped] = useState<{ to: string; from: string } | null>(null);
  // It arrived, or they went somewhere else.
  if (tapped && tapped.from !== pathname) setTapped(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return {
    path: tapped?.from === pathname && tapped.to ? tapped.to : pathname,
    tap: (to: string) => {
      setTapped({ to, from: pathname });
      // If it never comes, the bar goes back to the page that's really open.
      // Not null: React has already seen null while preparing the page that
      // never came, and would skip it as no change.
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setTapped({ to: "", from: "" }), 8000);
    },
  };
}

const METRICS: (typeof TABS)[number] = { href: "/metrics/charts", label: "Metrics", icon: "chart", also: ["/books", "/read"] };

const sideRow =
  "flex h-12 items-center gap-3 rounded-xl px-3 text-muted-foreground outline-none transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** Four places, always in the same spot: a bar on phones, a sidebar on computers. */
export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { path: open, tap } = useTappedPath();
  const { data: me } = useMe();
  const onPublicPage = pathname === "/" || PUBLIC.some((p) => under(pathname, p));
  const signedIn = me === undefined ? !onPublicPage : !!me;
  const { data: notices = [] } = useNotices();
  const { data: social } = useSocial();
  useLive(!!me);
  useFreshPlan(useToday());
  const teo = useTeo();
  const { app } = useReadingPreferences();
  const metrics = teo && app !== "BIBLETRACKER";
  const waiting = notices.some((n) => n.kind === "request");
  // A chapter has its own bar.
  const reading = /^\/read\/./.test(pathname);

  // The four main screens carry the name; the ones inside them have a way back.
  const home = TABS.some((t) => t.href === pathname) || (metrics && pathname === METRICS.href);

  // Reached from Settings, and as wide as the screen.
  const inner = under(pathname, "/resources") || under(pathname, "/challenge") || pathname.startsWith("/settings/");
  const wide = inner || pathname === "/plan/days";

  // One question at a time, with nowhere else to tap.
  if (pathname === "/start") return <main className="px-5 pt-[max(0.5rem,env(safe-area-inset-top))]">{children}</main>;

  if (!signedIn) {
    const front = pathname === "/" || FRONT.some((p) => under(pathname, p));
    return (
      <main className="mx-auto max-w-screen-xl px-5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-10">
        <div className={cn("flex h-14 items-center justify-between print:hidden", !front && !reading && "mb-4")}>
          {pathname !== "/" && (
            <Link href="/" className={cn("flex items-center font-semibold tracking-tight", front ? "-ml-1.5 h-11 gap-0.5 pr-3" : "gap-2")}>
              {front ? <><ChevronLeft className="h-5 w-5" />Back</> : <><AnimatedBibleLogo className="h-7 w-7 shrink-0" />Bible Tracker</>}
            </Link>
          )}
          {!front && <Link href="/login" className={textButton}>Sign in</Link>}
        </div>
        {children}
      </main>
    );
  }

  const links = TABS.map((tab) => {
    // Chapters open in another app, so the Bible's place goes to Metrics.
    const t = metrics && tab.href === "/books" ? METRICS : tab;
    const on = [t.href, ...t.also].some((p) => under(open, p)) && !(metrics && t.href === "/metrics" && METRICS.href === open);
    return { ...t, on, dot: t.href === "/groups" && waiting };
  });
  const at = links.findIndex((l) => l.on);
  const dot = <span className="absolute -top-[3px] -right-[5px] block h-[10px] w-[10px] rounded-full bg-destructive ring-2 ring-card" />;

  return (
    <>
      <nav aria-label="Main" className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col gap-1 border-r border-border bg-(--glass-bg) px-4 backdrop-blur-xl py-7 lg:flex print:hidden">
        <Link href="/today" className="mb-5 flex h-12 items-center gap-3 px-3 text-lg font-semibold tracking-tight">
          <AnimatedBibleLogo className="h-7 w-7 -mx-0.5 shrink-0" />
          Bible Tracker
        </Link>
        {links.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            prefetch
            onNavigate={() => tap(t.href)}
            aria-current={t.on ? "page" : undefined}
            className={cn("flex h-12 items-center gap-3 rounded-xl px-3 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50", t.on ? "bg-muted font-semibold" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}
          >
            <span className="relative">
              <Icon name={t.icon} className="block h-6 w-6" />
              {t.dot && dot}
            </span>
            {t.label}
          </Link>
        ))}
        <div className="mt-auto space-y-1 border-t border-border pt-4">
          <FeedbackButton
            trigger={
              <button type="button" className={cn(sideRow, "w-full")}>
                <Icon name="feedback" className="h-6 w-6" /> Feedback
              </button>
            }
          />
          {me && (
            <Link href="/settings" prefetch className={sideRow}>
              <span className="-mx-1"><AccountPicture me={me} name={social?.profile.name} className="h-8 w-8" /></span>
              <span className="min-w-0 truncate">{social?.profile.name || me.name || "Settings"}</span>
            </Link>
          )}
        </div>
      </nav>

      <Scroller>
      <main className={cn("relative px-5 pt-[max(0.5rem,env(safe-area-inset-top))] lg:ml-60 lg:px-10 lg:pt-8", reading ? "pb-32" : "pb-28 lg:pb-16")}>
        {/* On every page but a chapter, which has its own bar. */}
        {me && !reading && (
          <div className={cn("pointer-events-none absolute inset-x-5 top-[max(0.5rem,env(safe-area-inset-top))] z-20 mx-auto flex h-14 items-center justify-end lg:hidden print:hidden", !wide && "max-w-xl")}>
            <span className="pointer-events-auto"><AccountLink me={me} name={social?.profile.name} /></span>
          </div>
        )}
        {home && (
          <Link href="/today" className="mx-auto flex h-14 w-full max-w-xl items-center gap-2 font-semibold tracking-tight lg:hidden">
            <AnimatedBibleLogo className="h-7 w-7 shrink-0" />
            Bible Tracker
          </Link>
        )}
        {pathname === "/plan/days" && (
          <Link href="/plan" className="-ml-1.5 mb-2 inline-flex h-14 items-center gap-0.5 pr-3">
            <ChevronLeft className="h-5 w-5" />
            Reading plan
          </Link>
        )}
        {inner && (
          <Link href="/settings" className="-ml-1.5 mb-2 inline-flex h-14 items-center gap-0.5 pr-3">
            <ChevronLeft className="h-5 w-5" />
            Settings
          </Link>
        )}
        {children}
      </main>
      </Scroller>

      {!reading && (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-(--glass-bg) backdrop-blur-xl after:absolute after:inset-x-0 after:top-full after:h-40 after:bg-background pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
        >
          <div className="relative mx-auto flex h-17 max-w-xl px-2">
            {/* Slides to the open page. */}
            <span
              aria-hidden
              className={cn("absolute inset-y-1.5 left-2 w-[calc((100%-1rem)/4)] px-1.5 transition-transform duration-350 ease-[cubic-bezier(0.3,1.25,0.5,1)] motion-reduce:transition-none", at < 0 && "hidden")}
              style={{ transform: `translateX(${at * 100}%)` }}
            >
              <span className="block h-full rounded-xl bg-foreground/10" />
            </span>
            {links.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                prefetch
                onNavigate={() => tap(t.href)}
                aria-current={t.on ? "page" : undefined}
                className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", t.on ? "text-foreground" : "text-muted-foreground")}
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
