"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/* Outline icons on lucide's 24 grid (ISC). Each has a small movement, the `ic-`
   classes in globals.css, that IconMotion plays on a hover or a tap. */
const ICONS = {
  // sun-medium, with its movement, from lucide-animated.com (MIT).
  today: (
    <>
      <circle className="ic-pop" cx="12" cy="12" r="4" />
      {["M12 3v1", "M12 20v1", "M3 12h1", "M20 12h1", "m18.364 5.636-.707.707", "m6.343 17.657-.707.707", "m5.636 5.636.707.707", "m17.657 17.657.707.707"].map((d, i) => (
        <path key={d} className="ic-ray" style={{ animationDelay: `${(i + 1) * 0.1}s` }} d={d} />
      ))}
    </>
  ),
  // The page only shows while it turns.
  bible: (
    <>
      <path d="M12 7v14" />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
      <path className="ic-draw" pathLength={1} d="M5.5 8H8" />
      <path className="ic-draw" pathLength={1} d="M5.5 12H8" />
      <path className="ic-draw" pathLength={1} d="M16 8h2.5" />
      <path className="ic-draw" pathLength={1} d="M16 12h2.5" />
      <path className="ic-page" d="M12 7a4 4 0 0 1 4-4h5v15h-6a3 3 0 0 0-3 3z" />
    </>
  ),
  // Two people side by side, their shoulders meeting.
  friends: (
    <>
      <g className="ic-meet-a">
        <circle cx="7.25" cy="7.5" r="3.25" />
        <path d="M2 20v-1.5a5 5 0 0 1 10 0V20" />
      </g>
      <g className="ic-meet-b">
        <circle cx="16.75" cy="7.5" r="3.25" />
        <path d="M12 18.5a5 5 0 0 1 10 0V20" />
      </g>
    </>
  ),
  // The ring fills like progress does.
  you: (
    <>
      <path className="ic-draw" pathLength={1} d="M12 2a10 10 0 0 1 0 20 10 10 0 0 1 0-20" />
      <circle className="ic-nod" cx="12" cy="9.75" r="3.25" />
      <path d="M6.2 20.1a6 6 0 0 1 11.6 0" />
    </>
  ),
  plan: (
    <>
      <path d="M8 2v4M16 2v4M3 10h18" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path className="ic-draw" pathLength={1} d="m9 16 2 2 4-4" />
    </>
  ),
  link: (
    <g className="ic-fly">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </g>
  ),
  addDate: (
    <>
      <path d="M8 2v4M16 2v4M3 10h18M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8" />
      <path className="ic-plus" d="M19 16v6M16 19h6" />
    </>
  ),
  pdf: (
    <>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7zM14 2v4a2 2 0 0 0 2 2h4" />
      <path className="ic-down" d="M12 18v-6M9 15l3 3 3-3" />
    </>
  ),
  sheet: (
    <>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path className="ic-draw" pathLength={1} d="M3 9h18M3 15h18M9 9v12M15 9v12" />
    </>
  ),
  calendar: (
    <>
      <path d="M8 2v4M16 2v4M3 10h18" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <g className="ic-blink"><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" /></g>
    </>
  ),
  chart: (
    <>
      <path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <path className="ic-draw" pathLength={1} d="m7 13 3-3 4 4 5-5" />
    </>
  ),
  bell: (
    <g className="ic-swing">
      <path d="M10.268 21a2 2 0 0 0 3.464 0" />
      <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
    </g>
  ),
  invite: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path className="ic-plus" d="M19 8v6M22 11h-6" />
    </>
  ),
  settings: (
    <>
      <path d="M10 5H3M21 5h-7M21 12h-9M8 12H3M12 19H3M21 19h-5" />
      <path className="ic-left" d="M14 3v4M16 17v4" />
      <path className="ic-right" d="M8 10v4" />
    </>
  ),
  language: (
    <>
      <path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1" />
      <path className="ic-draw" pathLength={1} d="m22 22-5-10-5 10M14 18h6" />
    </>
  ),
  telegram: (
    <g className="ic-fly">
      <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
      <path d="m21.854 2.147-10.94 10.939" />
    </g>
  ),
  lock: (
    <>
      <rect width="18" height="11" x="3" y="11" rx="2" />
      <path className="ic-lift" d="M7 11V7a5 5 0 0 1 10 0v4" />
    </>
  ),
  bringIn: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path className="ic-down" d="M12 15V3M7 10l5 5 5-5" />
    </>
  ),
  takeOut: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path className="ic-up" d="M12 3v12M17 8l-5-5-5 5" />
    </>
  ),
  library: (
    <>
      <path d="M12 6v14M8 8v12M4 4v16" />
      <path className="ic-tilt" d="m16 6 4 14" />
    </>
  ),
  feedback: (
    <>
      <path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z" />
      <path className="ic-plus" d="M12 8v6M9 11h6" />
    </>
  ),
  reply: (
    <>
      <path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z" />
      <path className="ic-draw" pathLength={1} d="m10 8-3 3 3 3M17 14v-1a2 2 0 0 0-2-2H7" />
    </>
  ),
};

export type IconName = keyof typeof ICONS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      data-icon={name}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-5.5 w-5.5 shrink-0 overflow-visible", className)}
    >
      {ICONS[name]}
    </svg>
  );
}

/** The book from the app icon, in the same two shapes, with a finished edge. */
export function Book({ className }: { className?: string }) {
  const id = useId();
  const left = "M18 28 L65 41 L65 107 L18 94Z";
  const right = "M110 28 L63 41 L63 107 L110 94Z";
  const soft = { strokeWidth: 9, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 128 128" aria-hidden className={cn("shrink-0", className)}>
      <defs>
        <linearGradient id={`${id}l`} gradientUnits="userSpaceOnUse" x1="0" y1="24" x2="0" y2="112"><stop stopColor="#E3D6BA" /><stop offset="1" stopColor="#C2B18D" /></linearGradient>
        <linearGradient id={`${id}r`} gradientUnits="userSpaceOnUse" x1="0" y1="24" x2="0" y2="112"><stop stopColor="#FFFDF7" /><stop offset="1" stopColor="#EFE6D3" /></linearGradient>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="128" height="128"><path d={left} fill="#fff" stroke="#fff" {...soft} /></mask>
      </defs>
      <path d={left} fill={`url(#${id}l)`} stroke={`url(#${id}l)`} {...soft} />
      <path d={right} fill={`url(#${id}r)`} stroke={`url(#${id}r)`} {...soft} />
      <g mask={`url(#${id}m)`}><path d={right} fill="#A08C64" stroke="#A08C64" {...soft} /></g>
    </svg>
  );
}

/** The app icon: the cream book on night blue. */
export const Brand = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-night", className)}>
    <Book className="h-[74%] w-[74%]" />
  </span>
);
