import { api } from "@/lib/api";

/* This device's side of notifications. */

/** iPhones and iPads only allow them for a site on the Home Screen. */
export const isApplePhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export const canPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export async function pushSubscription() {
  if (!canPush()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Before signing out, so this person's notifications stop showing here.
 *  Never holds up signing out for long. */
export async function removeDevice() {
  const work = async () => {
    const sub = await pushSubscription();
    if (!sub) return;
    await fetch("/api/push", { method: "DELETE", body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    await sub.unsubscribe();
  };
  await Promise.race([work().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
}

/** Whether it's on for this account. Also tells the server it's still in use. */
export async function deviceIsOn() {
  const sub = await pushSubscription();
  if (!sub || Notification.permission !== "granted") return false;
  return (await api<{ on: boolean }>("/api/push", { method: "POST", body: JSON.stringify({ check: sub.endpoint }) })).on;
}

/** Changing a password signs out every device and stops their notifications.
 *  This one stays signed in, so it's put back. */
export async function keepDevice() {
  const sub = await pushSubscription();
  if (sub) await api("/api/push", { method: "POST", body: JSON.stringify({ subscription: sub.toJSON(), quiet: true }) });
}
