"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { bigButton } from "@/components/simple/classes";
import { CheckCircle, List, Row, Surface } from "@/components/simple/ui";
import { TelegramButton } from "@/components/telegram-button";
import { Input } from "@/components/ui/input";
import { usePush } from "@/hooks/use-push";
import { useUserSettings } from "@/hooks/use-user-settings";
import { api } from "@/lib/api";
import { NOTIFY_KINDS, wants, type Channel, type NotifyKind, type NotifyPrefs } from "@/lib/notify-prefs";
import type { TelegramIdentity, UserSettings } from "@/lib/types";

type Push = ReturnType<typeof usePush>;

/** Notifications from this phone or computer itself. */
function ThisDevice({ push: { state, ready, busy, turn } }: { push: Push }) {
  const help = {
    install: "On an iPhone, add this app to your Home Screen first: tap Share, then Add to Home Screen.",
    unsupported: "This browser can't show them. Try Safari or Chrome.",
    blocked: "They're blocked. Allow them in this device's settings, then reload.",
  };
  const on = state === "on";
  return state === "on" || state === "off" ? (
    <Row label="This device" pressed={on} disabled={busy || !ready} onClick={() => turn(!on)} trail={<CheckCircle on={on} />} />
  ) : (
    <Row label="This device" note={state ? help[state] : "One moment…"} />
  );
}

/** Which kinds to get, in the app and on Telegram. */
function Kinds({ telegram, push }: { telegram: TelegramIdentity | null; push: Push }) {
  const qc = useQueryClient();
  const { data: settings } = useUserSettings();
  const prefs = settings?.notify_prefs;
  const time = settings?.reminder_time ?? null;
  const save = useMutation({
    mutationFn: (c: { channel: Channel; kind: NotifyKind; on: boolean }) => api("/api/notifications", { method: "PUT", body: JSON.stringify(c) }),
    onMutate: async (c) => {
      await qc.cancelQueries({ queryKey: ["user-settings"] });
      qc.setQueryData<UserSettings | null>(["user-settings"], (old) => {
        if (!old) return old;
        const next: NotifyPrefs = { ...old.notify_prefs, [c.channel]: { ...old.notify_prefs?.[c.channel], [c.kind]: c.on } };
        if (c.kind === "reading" && c.on && !old.reminder_time) {
          const other = c.channel === "app" ? "telegram" : "app";
          next[other] = { ...next[other], reading: false };
        }
        return { ...old, notify_prefs: next, ...(c.kind === "reading" && c.on && !old.reminder_time && { reminder_time: "07:00" }) };
      });
    },
    onError: (e) => toast.error(e.message),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["user-settings"] });
      void qc.invalidateQueries({ queryKey: ["telegram-identity"] });
    },
  });
  const setTime = useMutation({
    mutationFn: (reminder_time: string) => api("/api/notifications", { method: "PUT", body: JSON.stringify({ time: reminder_time }) }),
    onError: (e) => toast.error(e.message),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["user-settings"] });
      void qc.invalidateQueries({ queryKey: ["telegram-identity"] });
    },
  });
  const channels: { id: Channel; name: string }[] = [{ id: "app", name: "App" }, ...(telegram?.notify ? [{ id: "telegram" as const, name: "Telegram" }] : [])];
  const isOn = (channel: Channel, kind: NotifyKind) => wants(prefs, channel, kind) && (kind !== "reading" || !!time);
  return (
    <Surface className="overflow-hidden">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-border">
            <th scope="col" className="px-5 py-3 font-semibold">Send me</th>
            {channels.map((c) => <th key={c.id} scope="col" className="w-18 py-3 text-center text-sm font-medium text-muted-foreground last:pr-2">{c.name}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {NOTIFY_KINDS.map((k) => (
            <tr key={k.id}>
              <th scope="row" className="py-1.5 pl-5 font-normal">{k.name}</th>
              {channels.map((c) => {
                const on = isOn(c.id, k.id);
                return (
                  <td key={c.id} className="py-1.5 text-center last:pr-2">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      aria-label={`${k.name}, ${c.name}`}
                      onClick={() => {
                        // The reading only reaches a device that's turned on.
                        if (c.id === "app" && k.id === "reading" && !on && push.state === "off" && push.ready) push.turn(true);
                        save.mutate({ channel: c.id, kind: k.id, on: !on });
                      }}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <CheckCircle on={on} />
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {time && channels.some((c) => isOn(c.id, "reading")) && (
        <div className="flex items-center justify-between gap-4 border-t border-border px-5 py-2.5">
          <label htmlFor="reminder">Daily reading at</label>
          <Input
            id="reminder"
            type="time"
            key={time}
            className="h-11 w-auto shrink-0 text-base"
            defaultValue={time}
            onBlur={(e) => e.target.value && e.target.value !== time && setTime.mutate(e.target.value)}
          />
        </div>
      )}
    </Surface>
  );
}

/** Where they arrive, and which kinds. */
export function Notifications({ telegram }: { telegram: TelegramIdentity | null }) {
  const qc = useQueryClient();
  const push = usePush();
  const [start, setStart] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (notify: boolean) =>
      api<{ on?: boolean; start?: string }>("/api/telegram-identity", { method: "POST", body: JSON.stringify({ notify }) }),
    onSuccess: (r) => {
      setStart(r.start ?? null);
      qc.setQueryData<TelegramIdentity | null>(["telegram-identity"], (old) => old && { ...old, notify: !!r.on });
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <>
      <List>
        <ThisDevice push={push} />
        {telegram && (
          <Row label="Telegram" pressed={telegram.notify} disabled={save.isPending} onClick={() => save.mutate(!telegram.notify)} trail={<CheckCircle on={telegram.notify} />} />
        )}
      </List>
      {!telegram && <TelegramButton className={bigButton} href="/api/auth/telegram/start?link=1&next=/settings">Link Telegram</TelegramButton>}
      {start && !telegram?.notify && (
        <a href={start} target="_blank" rel="noopener noreferrer" className={bigButton}>
          <Send aria-hidden className="h-4 w-4" /> Press Start in Bible Bot
        </a>
      )}
      <Kinds telegram={telegram} push={push} />
    </>
  );
}
