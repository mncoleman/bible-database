"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Me } from "@/hooks/use-me";

function initials(name: string) {
  const words = name.split(/[\s@._-]+/).filter(Boolean);
  const first = (w?: string) => (w ? [...w][0] : "");
  return (first(words[0]) + (words.length > 1 && !name.includes("@") ? first(words.at(-1)) : "")).toUpperCase();
}

/** Their Telegram picture, or their initials until it loads and without one. */
export function AccountPicture({ me, name, className }: { me: Me; name?: string | null; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className={cn("relative flex items-center justify-center overflow-hidden rounded-full bg-(--glass-bg) text-xs font-semibold text-foreground shadow-(--card-shadow) transition-colors", className)}>
      {initials(name || me.name || me.email)}
      {me.hasTelegram && (
        // The id keeps one person's picture from showing for the next one here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={me.id}
          src={`/api/me/photo?${me.id}`}
          alt=""
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(false)}
          className={`absolute inset-0 h-full w-full object-cover ${loaded ? "" : "opacity-0"}`}
        />
      )}
    </span>
  );
}

/** The way to Settings, in the corner on phones. */
export const AccountLink = ({ me, name }: { me: Me; name?: string | null }) => (
  // Bigger than the picture, so it's easy to tap.
  <Link href="/settings" prefetch aria-label="Profile and settings" className="group flex h-11 w-11 shrink-0 items-center justify-end outline-none">
    <AccountPicture me={me} name={name} className="h-8 w-8 group-hover:bg-muted group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50 group-active:bg-muted" />
  </Link>
);
