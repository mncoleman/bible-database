"use client";

import { ArrowDown, ArrowUp, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { CheckRow } from "@/components/check-row";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useUpdateUserSettings } from "@/hooks/use-user-settings";
import { CARDS, parseDashboard, type CardId, type Dashboard } from "@/lib/dashboard";

export function DashboardEditor({ dashboard }: { dashboard: Dashboard }) {
  const save = useUpdateUserSettings();
  const set = (next: Dashboard) =>
    save.mutate({ dashboard: next }, { onError: (e) => toast.error(e.message) });
  const move = (id: CardId, by: number) => {
    const order = dashboard.order.filter((x) => x !== id);
    order.splice(dashboard.order.indexOf(id) + by, 0, id);
    set({ ...dashboard, order });
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Arrange this page">
          <SlidersHorizontal className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Arrange this page</DialogTitle>
          <DialogDescription>
            Choose what shows on Today and in what order. Friends, groups and your plan only appear once you have them.
          </DialogDescription>
        </DialogHeader>
        <ul className="divide-y">
          {dashboard.order.map((id, i) => {
            const name = CARDS.find((c) => c.id === id)!.name;
            const hidden = dashboard.hidden.includes(id);
            return (
              <li key={id} className="flex items-center justify-between gap-2 py-1.5">
                <CheckRow
                  on={!hidden}
                  label={name}
                  onChange={(on) =>
                    set({
                      ...dashboard,
                      hidden: on ? dashboard.hidden.filter((x) => x !== id) : [...dashboard.hidden, id],
                    })
                  }
                />
                <span className="flex shrink-0">
                  <Button variant="ghost" size="icon" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(id, -1)}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Move ${name} down`}
                    disabled={i === dashboard.order.length - 1}
                    onClick={() => move(id, 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                </span>
              </li>
            );
          })}
        </ul>
        <Button variant="outline" className="justify-self-start" onClick={() => set(parseDashboard(null))}>
          Reset
        </Button>
      </DialogContent>
    </Dialog>
  );
}
