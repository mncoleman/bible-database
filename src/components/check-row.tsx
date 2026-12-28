"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function CheckRow({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="relative z-10 flex items-center gap-2.5 py-1 text-left text-sm"
    >
      <Box on={on} />
      {label}
    </button>
  );
}

export const Box = ({ on }: { on: boolean }) => (
  <span
    className={cn(
      "flex h-5 w-5 shrink-0 items-center justify-center rounded border",
      on ? "border-primary bg-primary text-primary-foreground" : "border-foreground/30"
    )}
  >
    {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
  </span>
);
