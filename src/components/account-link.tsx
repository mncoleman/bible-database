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
      className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-(--glass-bg) text-sm font-semibold shadow-(--card-shadow) outline-none transition-colors hover:bg-muted active:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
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
    </Link>
  );
}
