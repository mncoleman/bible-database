"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Menu, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { CheckRow } from "@/components/check-row";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useUpdateUserSettings } from "@/hooks/use-user-settings";
import { CARDS, parseDashboard, type CardId, type Dashboard } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

/** Chooses what the home page shows and in which order. */
export function Arrange({ dashboard, className }: { dashboard: Dashboard; className?: string }) {
  const save = useUpdateUserSettings();
  // Shown until the save lands, so a dropped row doesn't jump back for a moment.
  const [dropped, setDropped] = useState<CardId[] | null>(null);
  const order = dropped ?? dashboard.order;
  const set = (next: Dashboard) =>
    save.mutate({ dashboard: next }, { onError: (e) => toast.error(e.message), onSettled: () => setDropped(null) });

  const list = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<{ from: number; y0: number; dy: number; row: number } | null>(null);
  const clamp = (i: number) => Math.max(0, Math.min(order.length - 1, i));
  const to = drag ? clamp(drag.from + Math.round(drag.dy / drag.row)) : -1;

  const move = (from: number, dest: number) => {
    if (dest === from) return;
    const next = [...order];
    next.splice(dest, 0, ...next.splice(from, 1));
    setDropped(next);
    set({ ...dashboard, order: next });
  };

  // Moving a row in the page drops keyboard focus from its handle.
  const refocus = useRef<CardId | null>(null);
  useLayoutEffect(() => {
    if (!refocus.current) return;
    list.current?.querySelector<HTMLElement>(`[data-handle="${refocus.current}"]`)?.focus();
    refocus.current = null;
  }, [order]);

  const shift = (i: number) => {
    if (!drag) return undefined;
    if (i === drag.from) {
      const top = -drag.from * drag.row;
      const bottom = (order.length - 1 - drag.from) * drag.row;
      return Math.max(top, Math.min(bottom, drag.dy));
    }
    if (i > drag.from && i <= to) return -drag.row;
    if (i < drag.from && i >= to) return drag.row;
    return 0;
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Customize this page" className={className}>
          <SlidersHorizontal className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Customize</DialogTitle>
        </DialogHeader>
        <ul ref={list} className={cn(drag && "select-none")}>
          {order.map((id, i) => {
            const name = CARDS.find((c) => c.id === id)!.name;
            const hidden = dashboard.hidden.includes(id);
            return (
              <li
                key={id}
                style={drag ? { transform: `translateY(${shift(i)}px)` } : undefined}
                className={cn(
                  "flex items-center justify-between gap-2 border-b py-0.5 last:border-b-0",
                  drag && i !== drag.from && "transition-transform duration-150 motion-reduce:transition-none",
                  drag?.from === i && "relative z-20 rounded-md border-transparent bg-accent shadow-lg"
                )}
              >
                <CheckRow
                  on={!hidden}
                  label={name}
                  onChange={(on) =>
                    set({
                      ...dashboard,
                      order,
                      hidden: on ? dashboard.hidden.filter((x) => x !== id) : [...dashboard.hidden, id],
                    })
                  }
                />
                <button
                  type="button"
                  data-handle={id}
                  aria-label={`Move ${name}, ${i + 1} of ${order.length}. Use the up and down arrow keys.`}
                  className="flex h-10 w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
                  onPointerDown={(e) => {
                    if (e.button !== 0 || drag) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const row = e.currentTarget.closest("li")!.getBoundingClientRect().height;
                    setDrag({ from: i, y0: e.clientY, dy: 0, row });
                  }}
                  onPointerMove={(e) => {
                    const y = e.clientY;
                    setDrag((d) => (d?.from === i ? { ...d, dy: y - d.y0 } : d));
                  }}
                  onPointerUp={() => {
                    if (drag?.from !== i) return;
                    setDrag(null);
                    move(i, to);
                  }}
                  onPointerCancel={() => setDrag(null)}
                  onKeyDown={(e) => {
                    const by = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
                    if (!by || drag) return;
                    e.preventDefault();
                    refocus.current = id;
                    move(i, clamp(i + by));
                  }}
                >
                  <Menu className="h-5 w-5" />
                </button>
              </li>
            );
          })}
        </ul>
        <CheckRow on={!dashboard.noCounts} label="Verse counts" onChange={(on) => set({ ...dashboard, order, noCounts: !on })} />
        <CheckRow on={!!dashboard.week} label="Last seven days" onChange={(on) => set({ ...dashboard, order, week: on })} />
        <Button variant="outline" className="justify-self-start" onClick={() => { setDropped(null); set(parseDashboard(null)); }}>
          Reset
        </Button>
      </DialogContent>
    </Dialog>
  );
}
