"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckRow } from "@/components/check-row";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { TelegramIdentity } from "@/lib/types";

/** The switch for messages from Bible Bot. */
export function TelegramNotifications({ on }: { on: boolean }) {
  const qc = useQueryClient();
  const [start, setStart] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (notify: boolean) =>
      api<{ on: boolean; start?: string }>("/api/telegram-identity", { method: "POST", body: JSON.stringify({ notify }) }),
    onSuccess: (r) => {
      setStart(r.start ?? null);
      qc.setQueryData<TelegramIdentity | null>(["telegram-identity"], (old) => old && { ...old, notify: r.on });
      if (!r.start) toast.success(r.on ? "Notifications are on" : "Notifications are off");
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-2">
      <CheckRow
        on={on}
        onChange={(v) => !save.isPending && save.mutate(v)}
        label="Get notifications on Telegram"
      />
      <p className="text-sm text-muted-foreground">
        Bible Bot messages you about friend requests, people joining your groups and replies to your feedback.
      </p>
      {start && !on && (
        <div className="space-y-2 rounded-md border p-3">
          <p className="text-sm">One more step: open Bible Bot and press Start. That turns notifications on.</p>
          <Button asChild size="sm" className="relative z-10">
            <a href={start} target="_blank" rel="noopener noreferrer">
              Open Bible Bot
            </a>
          </Button>
        </div>
      )}
    </div>
  );
}
