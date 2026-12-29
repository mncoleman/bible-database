"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { canPush, deviceIsOn, isApplePhone, pushSubscription } from "@/lib/push-device";

type State = "on" | "off" | "blocked" | "install" | "unsupported";
const KEY = ["push"];

const bytes = (key: string) =>
  Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function stateHere(): Promise<State> {
  if (!canPush()) return isApplePhone() ? "install" : "unsupported";
  if (!(await navigator.serviceWorker.getRegistration())) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return (await deviceIsOn()) ? "on" : "off";
}

/** The browser's push service can be blocked or away, and then never answers. */
const soon = <T,>(work: Promise<T>) =>
  Promise.race([
    work,
    new Promise<never>((_, no) =>
      setTimeout(() => no(new Error("This browser couldn't turn notifications on. Please try again later.")), 20_000)
    ),
  ]);

/** Notifications on this device. */
export function usePush() {
  const qc = useQueryClient();
  const { data: state } = useQuery({ queryKey: KEY, queryFn: stateHere, staleTime: 0, networkMode: "always" });
  // Loaded ahead: Safari only lets a tap ask for permission if nothing else is
  // waited for first.
  const { data: key } = useQuery({
    queryKey: ["push-key"],
    queryFn: async () => (await api<{ key: string }>("/api/push")).key,
    enabled: state === "off" || state === "blocked",
    staleTime: Infinity,
  });

  const change = useMutation({
    mutationFn: async (allowed: NotificationPermission | null): Promise<State> => {
      if (!allowed) {
        const sub = await pushSubscription();
        if (sub) {
          await api("/api/push", { method: "DELETE", body: JSON.stringify({ endpoint: sub.endpoint }) });
          await sub.unsubscribe();
        }
        return "off";
      }
      if (allowed !== "granted") return allowed === "denied" ? "blocked" : "off";
      const registration = await soon(navigator.serviceWorker.ready);
      // One left from another account or older keys can't be reused.
      await (await registration.pushManager.getSubscription())?.unsubscribe();
      const sub = await soon(registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key!) }));
      await api("/api/push", { method: "POST", body: JSON.stringify({ subscription: sub.toJSON() }) });
      return "on";
    },
    onSuccess: (next, allowed) => {
      qc.setQueryData(KEY, next);
      if (next === "on") toast.success("Notifications are on");
      if (next === "off" && !allowed) toast.success("Notifications are off");
    },
    onError: (e) => toast.error(e.message),
  });
  return {
    state,
    ready: !!key || state === "on",
    busy: change.isPending,
    // Asked here and nowhere later: Safari only allows it right in the tap.
    turn: (on: boolean) => {
      if (!on) return change.mutate(null);
      void Notification.requestPermission().then((allowed) => change.mutate(allowed));
    },
  };
}
