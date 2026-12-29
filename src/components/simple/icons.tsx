"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/* Two solid shapes on a 128 grid: a light one behind, a deeper one in front,
   and a darker tone where they cross. Corners are 10 to 13, nothing is thinner
   than 15, and nothing is outlined. */
const box = (x: number, y: number, w: number, h: number, r = 12) => <rect x={x} y={y} width={w} height={h} rx={r} />;
const disc = (x: number, y: number, r: number) => <circle cx={x} cy={y} r={r} />;
const shape = (d: string) => <path d={d} strokeWidth="9" strokeLinejoin="round" stroke="currentColor" />;

type Drawing = { light: string; base: string; cross: string; back: React.ReactNode; front: React.ReactNode };

const DRAWINGS = {
  today: { light: "#FFCB5C", base: "#E8743B", cross: "#B04A1E", back: disc(64, 50, 33), front: box(14, 64, 100, 40) },
  bible: {
    light: "#E7C88F", base: "#3E63B8", cross: "#27417F",
    back: shape("M20 28 L70 42 L70 106 L20 92Z"),
    front: shape("M108 28 L58 42 L58 106 L108 92Z"),
  },
  friends: {
    light: "#8FD6C4", base: "#1F8A78", cross: "#145F56",
    back: <>{disc(44, 40, 21)}{box(14, 66, 64, 40, 20)}</>,
    front: <>{disc(82, 50, 21)}{box(50, 76, 64, 38, 19)}</>,
  },
  you: { light: "#A9BDF2", base: "#5A62C9", cross: "#383E90", back: box(20, 66, 88, 46, 23), front: disc(64, 48, 31) },
  plan: {
    light: "#A8D3F5", base: "#2F7DC0", cross: "#1E5688",
    back: box(16, 42, 96, 72),
    front: <>{box(16, 24, 96, 34)}{box(32, 12, 16, 26, 8)}{box(80, 12, 16, 26, 8)}</>,
  },
  bell: {
    light: "#FFC98A", base: "#D9583B", cross: "#983521",
    back: disc(64, 96, 19),
    front: shape("M64 18 C44 18 35 33 35 52 L35 66 L23 88 L105 88 L93 66 L93 52 C93 33 84 18 64 18Z"),
  },
  invite: {
    light: "#8FD6C4", base: "#1F8A78", cross: "#145F56",
    back: <>{disc(50, 40, 25)}{box(14, 70, 74, 40, 20)}</>,
    front: <>{box(82, 58, 17, 52, 8)}{box(64, 75.5, 53, 17, 8)}</>,
  },
  settings: {
    light: "#C3CBD8", base: "#5B677A", cross: "#3A4454",
    back: <>{box(14, 32, 100, 18, 9)}{box(14, 78, 100, 18, 9)}</>,
    front: <>{disc(44, 41, 19)}{disc(84, 87, 19)}</>,
  },
  language: {
    light: "#B5DDA0", base: "#4C9250", cross: "#2F6335",
    back: disc(64, 64, 50),
    front: <>{box(14, 56, 100, 16, 8)}<ellipse cx="64" cy="64" rx="21" ry="50" /></>,
  },
  telegram: {
    light: "#9ADCF3", base: "#2A93C9", cross: "#1A648D",
    back: shape("M110 20 L46 66 L50 106 L70 86Z"),
    front: shape("M110 20 L18 58 L88 102Z"),
  },
  lock: {
    light: "#F2CE7A", base: "#B9812B", cross: "#805618",
    back: <path d="M42 68 V44 a22 22 0 0 1 44 0 V68" fill="none" stroke="currentColor" strokeWidth="16" />,
    front: box(22, 54, 84, 58),
  },
  bringIn: {
    light: "#C3CBD8", base: "#5A62C9", cross: "#383E90",
    back: box(16, 76, 96, 36), front: <>{box(55, 14, 18, 50, 9)}{shape("M38 56 L90 56 L64 88Z")}</>,
  },
  takeOut: {
    light: "#C3CBD8", base: "#1F8A78", cross: "#145F56",
    back: box(16, 76, 96, 36), front: <>{box(55, 44, 18, 48, 9)}{shape("M38 50 L90 50 L64 18Z")}</>,
  },
  library: {
    light: "#F0B9A6", base: "#B8493F", cross: "#7D2C27",
    back: <>{box(16, 18, 36, 92)}{box(78, 34, 34, 76)}</>, front: box(40, 44, 48, 66),
  },
  feedback: {
    light: "#D8BFF0", base: "#8450B4", cross: "#583179",
    back: box(14, 16, 78, 56),
    front: <>{box(36, 46, 78, 48)}{shape("M84 88 L104 88 L104 110Z")}</>,
  },
  reply: {
    light: "#D8BFF0", base: "#8450B4", cross: "#583179",
    back: <>{box(14, 28, 88, 60)}{shape("M30 84 L52 84 L30 106Z")}</>,
    front: disc(94, 36, 20),
  },
} satisfies Record<string, Drawing>;

export type IconName = keyof typeof DRAWINGS;

/** One of the app's own icons. Quiet ones are gray, for a tab that isn't open. */
export function Icon({ name, quiet, className }: { name: IconName; quiet?: boolean; className?: string }) {
  const id = useId();
  const d: Drawing = DRAWINGS[name];
  const paint = (tone: "light" | "base" | "cross") => (quiet ? `var(--icon-${tone})` : d[tone]);
  return (
    <svg viewBox="0 0 128 128" aria-hidden className={cn("h-7 w-7 shrink-0", className)}>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="128" height="128">
        <g fill="#fff" color="#fff">{d.back}</g>
      </mask>
      <g style={{ color: paint("light"), fill: paint("light") }}>{d.back}</g>
      <g style={{ color: paint("base"), fill: paint("base") }}>{d.front}</g>
      <g mask={`url(#${id})`}>
        <g style={{ color: paint("cross"), fill: paint("cross") }}>{d.front}</g>
      </g>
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
