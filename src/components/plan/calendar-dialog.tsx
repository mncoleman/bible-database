"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Copy } from "lucide-react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/social/confirm-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { api } from "@/lib/api";

const KEY = ["calendar-link"];
const ask = (replace: boolean) =>
  api<{ url: string }>("/api/plan/calendar", { method: "POST", body: JSON.stringify({ replace }) }).then((r) => r.url);

/** A calendar that follows the saved plan, or a one-time file. */
export function CalendarDialog({ onDownload, trigger }: { onDownload: () => void; /** In place of the usual button. */ trigger?: React.ReactNode }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { data: url, error, refetch } = useQuery({ queryKey: KEY, queryFn: () => ask(false), enabled: open, staleTime: Infinity });
  const replace = useMutation({
    mutationFn: () => ask(true),
    onSuccess: (made) => {
      qc.setQueryData(KEY, made);
      toast.success("New address made. The old one no longer works.");
    },
    onError: (e) => toast.error(e.message),
  });
  const webcal = url?.replace(/^https?:/, "webcal:");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm">
            <CalendarPlus className="h-4 w-4" /> Add to calendar
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add to calendar</DialogTitle>
          <DialogDescription>
            Each day&apos;s reading shows in your calendar and follows any change to your plan. Calendar apps check for
            changes a few times a day at most. Google can take a day.
          </DialogDescription>
        </DialogHeader>
        {url && webcal ? (
          <div className="grid gap-2">
            <Button asChild>
              <a href={webcal}>Apple Calendar or Outlook</a>
            </Button>
            <Button asChild variant="outline">
              <a
                href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Google Calendar (on a computer)
              </a>
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                navigator.clipboard.writeText(url).then(
                  () => toast.success("Address copied"),
                  () => toast.message(url, { duration: 15000 })
                )
              }
            >
              <Copy className="h-4 w-4" /> Copy the address
            </Button>
          </div>
        ) : error ? (
          <Button variant="outline" onClick={() => refetch()}>
            That didn&apos;t load. Try again
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">Loading…</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-foreground/10 pt-4">
          <Button variant="ghost" size="sm" onClick={onDownload}>
            Download a file instead
          </Button>
          {url && (
            <ConfirmButton
              variant="ghost"
              disabled={replace.isPending}
              title="Make a new address?"
              text="Do this if someone else has yours. Calendars using the old one stop updating, so add the new one again."
              confirm="Make a new one"
              onConfirm={() => replace.mutate()}
            >
              Make a new address
            </ConfirmButton>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
