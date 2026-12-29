"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { bigButton } from "@/components/simple/classes";
import { CheckCircle, List, Row } from "@/components/simple/ui";
import { TelegramButton } from "@/components/telegram-button";
import { Input } from "@/components/ui/input";
import { usePush } from "@/hooks/use-push";
import { api } from "@/lib/api";
import type { TelegramIdentity } from "@/lib/types";

/** "07:00" as people say it. */
export const clock = (time: string) =>
  new Date(`2000-01-01T${time}`).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** Notifications from this phone or computer itself. */
function ThisDevice() {
  const { state, ready, busy, turn } = usePush();
  const help = {
    install: "On an iPhone, add this app to your Home Screen first: tap Share, then Add to Home Screen.",
    unsupported: "This browser can't show them. Try Safari or Chrome.",
    blocked: "They're blocked. Allow them in this device's settings, then reload.",
  };
  const on = state === "on";
  return (
    <List>
      {state === "on" || state === "off" ? (
        <Row
          label="This device"
          note="Friends, groups and replies"
          pressed={on}
          disabled={busy || !ready}
          onClick={() => turn(!on)}
          trail={<CheckCircle on={on} />}
        />
      ) : (
        <Row label="This device" note={state ? help[state] : "One moment…"} />
      )}
    </List>
  );
}

type Change = { notify: boolean } | { reminder: string | null };

/** On this device, messages from Bible Bot, and when the day's reading arrives. */
export function Notifications({ telegram }: { telegram: TelegramIdentity | null }) {
  const qc = useQueryClient();
  const [start, setStart] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (change: Change) =>
      api<{ on?: boolean; start?: string }>("/api/telegram-identity", { method: "POST", body: JSON.stringify(change) }),
    onSuccess: (r, change) => {
      if ("notify" in change) setStart(r.start ?? null);
      qc.setQueryData<TelegramIdentity | null>(
        ["telegram-identity"],
        (old) => old && { ...old, ...("notify" in change ? { notify: !!r.on } : { reminder: change.reminder }) }
      );
    },
    onError: (e) => toast.error(e.message),
  });

  if (!telegram) {
    return (
      <>
        <ThisDevice />
        <div className="space-y-3">
          <p className="text-muted-foreground">Link Telegram to get your reading there each day.</p>
          <TelegramButton className={bigButton} href="/api/auth/telegram/start?link=1&next=/settings">Link Telegram</TelegramButton>
        </div>
      </>
    );
  }
  return (
    <>
      <ThisDevice />
      <List>
        <Row
          label="Telegram messages"
          note="Friends, groups and replies"
          pressed={telegram.notify}
          disabled={save.isPending}
          onClick={() => save.mutate({ notify: !telegram.notify })}
          trail={<CheckCircle on={telegram.notify} />}
        />
        {telegram.notify && (
          <Row
            label="Daily reading"
            pressed={!!telegram.reminder}
            disabled={save.isPending}
            onClick={() => save.mutate({ reminder: telegram.reminder ? null : "07:00" })}
            trail={<CheckCircle on={!!telegram.reminder} />}
          />
        )}
        {telegram.notify && telegram.reminder && (
          <Row
            label={<label htmlFor="reminder">Time</label>}
            trail={
              <Input
                id="reminder"
                type="time"
                className="h-11 w-auto shrink-0 text-base"
                defaultValue={telegram.reminder}
                onBlur={(e) => e.target.value && e.target.value !== telegram.reminder && save.mutate({ reminder: e.target.value })}
              />
            }
          />
        )}
      </List>
      {start && !telegram.notify && (
        <a href={start} target="_blank" rel="noopener noreferrer" className={bigButton}>
          <Send aria-hidden className="h-4 w-4" /> Press Start in Bible Bot
        </a>
      )}
    </>
  );
}
