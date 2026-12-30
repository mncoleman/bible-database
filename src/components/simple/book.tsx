import { useId } from "react";
import { cn } from "@/lib/utils";

/** A cream book, for the night blue card on Today. */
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
