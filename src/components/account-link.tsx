"use client";

import { useState } from "react";
import Link from "next/link";
import type { Me } from "@/hooks/use-me";
import { cn } from "@/lib/utils";

const SHOW = "show-account-settings";

/** Settings listens for this, in case it's already open on another tab. */
export const onShowAccount = (show: () => void) => {
  window.addEventListener(SHOW, show);
  return () => window.removeEventListener(SHOW, show);
};

function initials(name: string) {
  const words = name.split(/[\s@._-]+/).filter(Boolean);
  const first = (w?: string) => (w ? [...w][0] : "");
  return (first(words[0]) + (words.length > 1 && !name.includes("@") ? first(words.at(-1)) : "")).toUpperCase();
}

/** Their Telegram picture, or their initials until it loads and without one. */
export function AccountLink({ me, className }: { me: Me; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <Link
      href="/settings"
      aria-label="Account settings"
      onClick={() => window.dispatchEvent(new Event(SHOW))}
      className={cn(
        "relative ml-1 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-foreground/15 bg-foreground/10 text-xs font-medium outline-none transition-shadow after:absolute after:inset-0 after:rounded-full after:transition-colors hover:after:bg-foreground/10 focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className
      )}
    >
      {initials(me.name || me.email)}
      {me.hasTelegram && (
        // The id keeps one person's picture from showing for the next one here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={me.id}
          src={`/api/me/photo?${me.id}`}
          alt=""
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(false)}
          className={cn("absolute inset-0 h-full w-full object-cover", !loaded && "opacity-0")}
        />
      )}
    </Link>
  );
}
