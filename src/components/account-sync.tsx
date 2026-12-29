"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { PUBLIC } from "@/lib/public-pages";
import { useMe } from "@/hooks/use-me";
import { useUpdateUserSettings, useUserSettings } from "@/hooks/use-user-settings";
import { deviceIsOn, pushSubscription } from "@/lib/push-device";
import { keptInvite } from "@/lib/social/invite";

/** Small things to do once someone is signed in: remember their time zone, so
 *  friends see the right day, and take them back to an invite they opened. */
export function AccountSync() {
  const router = useRouter();
  const qc = useQueryClient();
  const pathname = usePathname();
  const { data: me } = useMe();
  const { data: settings } = useUserSettings();
  const { mutate } = useUpdateUserSettings();
  const saved = settings?.timezone;
  const tried = useRef(false);

  useEffect(() => {
    // Once per visit: a failed save must not start a loop, and neither must two
    // devices in different places.
    if (saved === undefined || tried.current) return;
    tried.current = true;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timezone && timezone !== saved) mutate({ timezone });
  }, [saved, mutate]);

  // Signed out from another device while this page was open.
  useEffect(() => {
    if (me !== null || pathname === "/") return;
    if (PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return;
    window.location.replace("/login");
  }, [me, pathname]);

  useEffect(() => {
    if (!me || pathname === "/invite") return;
    const invite = keptInvite();
    if (invite) router.replace(`/invite#${invite}`);
  }, [me, pathname, router]);

  // The offline copy belongs to whoever was here last.
  useEffect(() => {
    if (!me) return;
    try {
      const last = localStorage.getItem("last-account");
      localStorage.setItem("last-account", me.id);
      if (!last || last === me.id) return void deviceIsOn().catch(() => {});
    } catch {
      return;
    }
    navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_AUTH_CACHE" });
    // Their notifications too.
    void pushSubscription().then((s) => s?.unsubscribe()).catch(() => {});
    void qc.invalidateQueries();
  }, [me, qc]);

  return null;
}
