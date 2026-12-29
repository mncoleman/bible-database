import { cn } from "@/lib/utils";

/* Outline icons on lucide's 24 grid (ISC). Each has a small movement that plays
   when its button or link is hovered, tapped or becomes the open page: the
   `ic-` classes in globals.css. */
const ICONS = {
  today: (
    <>
      <circle cx="12" cy="12" r="4" />
      <g className="ic-turn">
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </g>
    </>
  ),
  bible: (
    <>
      <path d="M12 7v14" />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
      <path className="ic-page" d="M12 7a4 4 0 0 1 4-4h5v15h-6a3 3 0 0 0-3 3z" />
    </>
  ),
  friends: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <g className="ic-in">
        <path d="M16 3.128a4 4 0 0 1 0 7.744M22 21v-2a4 4 0 0 0-3-3.87" />
      </g>
    </>
  ),
  you: (
    <>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle className="ic-nod" cx="12" cy="7" r="4" />
    </>
  ),
  plan: (
    <>
      <path d="M8 2v4M16 2v4M3 10h18" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path className="ic-draw" pathLength={1} d="m9 16 2 2 4-4" />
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
  colors: (
    <>
      <path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z" />
      <g className="ic-blink"><path d="M13.5 6.5h.01M17.5 10.5h.01M6.5 12.5h.01M8.5 7.5h.01" /></g>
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
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-5.5 w-5.5 shrink-0", className)}
    >
      {ICONS[name]}
    </svg>
  );
}
