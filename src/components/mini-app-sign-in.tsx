"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { insideTelegram, tellTelegram } from "@/lib/telegram-in-app";
import { safeNext } from "@/lib/safe-next";

const KEY = "signed-in-as";

/** Opened from Bible Bot, the address ends in a signed note of who opened it.
 *  Signs them in with it, so there's nothing to tap. */
export function MiniAppSignIn() {
  useEffect(() => {
    const hash = new URLSearchParams(location.hash.slice(1));
    const initData = hash.get("tgWebAppData");
    if (!initData || !insideTelegram()) return;
    // It works like a password, so it shouldn't stay in the address.
    // Next.js only notices once it has started, and would put it back otherwise.
    setTimeout(() => history.replaceState(null, "", location.pathname + location.search));
    tellTelegram("web_app_ready");
    tellTelegram("web_app_expand");

    void (async () => {
      const res = await fetch("/api/auth/telegram/mini-app", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initData }),
      });
      const json = (await res.json()) as { already?: boolean; name?: string; isNew?: boolean; error?: string };
      if (json.already) return;
      const onLogin = location.pathname === "/login";
      if (!res.ok) {
        if (onLogin && json.error) location.replace(`/login?error=${encodeURIComponent(json.error)}`);
        else if (json.error === "telegram_not_in_group") {
          toast("You're not signed in", {
            description: "This Telegram account isn't in the Bible Reading Challenge group.",
            action: { label: "Request an account", onClick: () => location.assign("/request-account") },
            duration: 12000,
          });
        }
        return;
      }
      sessionStorage.setItem(KEY, json.name || "your Telegram account");
      const next = onLogin ? safeNext(new URLSearchParams(location.search).get("next")) : null;
      const here = location.pathname + location.search;
      const front = onLogin || location.pathname === "/";
      location.replace(next ?? (front || location.pathname === "/today" ? (json.isNew ? "/start" : "/today") : here));
    })().catch(() => {});
  }, []);

  // After the page it leads to has loaded: says whose account this is.
  useEffect(() => {
    const name = sessionStorage.getItem(KEY);
    if (!name || location.hash.includes("tgWebAppData")) return;
    sessionStorage.removeItem(KEY);
    // The toaster starts after this.
    setTimeout(() => toast.success(`Signed in as ${name}`, { duration: 4000 }));
  }, []);

  return null;
}
