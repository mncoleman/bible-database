"use client";

import { useState } from "react";
import Link from "next/link";
import type { Me } from "@/hooks/use-me";

function initials(name: string) {
  const words = name.split(/[\s@._-]+/).filter(Boolean);
  const first = (w?: string) => (w ? [...w][0] : "");
  return (first(words[0]) + (words.length > 1 && !name.includes("@") ? first(words.at(-1)) : "")).toUpperCase();
}

/** The way to Settings: their Telegram picture, or their initials until it
 *  loads and without one. */
export function AccountLink({ me, name }: { me: Me; name?: string | null }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <Link
      href="/settings"
      prefetch
      aria-label="Profile and settings"
      // Bigger than the picture, so it's easy to tap.
      className="group flex h-11 w-11 shrink-0 items-center justify-end outline-none"
    >
      <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-(--glass-bg) text-xs font-semibold shadow-(--card-shadow) transition-colors group-hover:bg-muted group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50 group-active:bg-muted lg:h-11 lg:w-11 lg:text-sm">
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
    </Link>
  );
}
