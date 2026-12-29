"use client";

import { useTeo } from "@/hooks/use-teo";
import { useState } from "react";
import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** A short explanation behind an "i": on hover with a mouse, on a tap anywhere. */
export function InfoTip({ label, children }: { label: string; children: React.ReactNode }) {
  const teo = useTeo();
  const [open, setOpen] = useState(false);
  // Opened by a click, it stays when the mouse moves away.
  const [kept, setKept] = useState(false);
  const change = (next: boolean) => {
    setOpen(next);
    if (!next) setKept(false);
  };
  if (teo) return null;
  return (
    <Popover open={open} onOpenChange={(next) => !next && change(false)}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
          onPointerLeave={(e) => e.pointerType === "mouse" && !kept && setOpen(false)}
          onClick={(e) => {
            e.preventDefault();
            if (kept) change(false);
            else {
              setOpen(true);
              setKept(true);
            }
          }}
          className="-my-2 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Info className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" collisionPadding={16} className="w-64 rounded-xl p-4 text-sm" onOpenAutoFocus={(e) => e.preventDefault()}>
        {children}
      </PopoverContent>
    </Popover>
  );
}
