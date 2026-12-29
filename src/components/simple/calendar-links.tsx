"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BigButton, List, Row } from "@/components/simple/ui";
import { ConfirmButton } from "@/components/social/confirm-button";
import { api } from "@/lib/api";

const KEY = ["calendar-link"];
const ask = (replace: boolean) =>
  api<{ url: string }>("/api/plan/calendar", { method: "POST", body: JSON.stringify({ replace }) }).then((r) => r.url);

/** A calendar that follows the saved plan, or a one-time file. */
export function CalendarLinks({ onDownload }: { onDownload: () => void }) {
  const qc = useQueryClient();
  const { data: url, error, refetch } = useQuery({ queryKey: KEY, queryFn: () => ask(false), staleTime: Infinity });
  const replace = useMutation({
    mutationFn: () => ask(true),
    onSuccess: (made) => {
      qc.setQueryData(KEY, made);
      toast.success("New address made. The old one no longer works.");
    },
    onError: (e) => toast.error(e.message),
  });
  if (error) return <BigButton onClick={() => refetch()}>Try again</BigButton>;
  if (!url) return <div role="status" aria-label="Loading" className="h-60 animate-pulse rounded-[20px] bg-skeleton" />;
  const webcal = url.replace(/^https?:/, "webcal:");
  return (
    <>
      <List>
        <Row label="Apple or Outlook" onClick={() => window.location.assign(webcal)} />
        <Row label="Google" note="Works best on a computer" external href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`} />
        <Row
          label="Copy the address"
          trail={null}
          onClick={() =>
            navigator.clipboard.writeText(url).then(
              () => toast.success("Address copied"),
              () => toast.message("Copy this address", { description: url, duration: 15000 })
            )
          }
        />
        <Row label="Download a file" note="Doesn't follow later changes" trail={null} onClick={onDownload} />
      </List>
      <div className="text-center">
        <ConfirmButton
          variant="ghost"
          className="text-muted-foreground"
          disabled={replace.isPending}
          title="Make a new address?"
          text="Do this if someone else has yours. Calendars using the old one stop updating, so add the new one again."
          confirm="Make a new one"
          onConfirm={() => replace.mutate()}
        >
          Make a new address
        </ConfirmButton>
      </div>
    </>
  );
}
