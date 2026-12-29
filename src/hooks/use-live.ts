"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { wants } from "@/lib/notify-prefs";
import type { Notice } from "@/lib/social/types";
import type { UserSettings } from "@/lib/types";

const KEY = ["social", "notices"];

const said = (n: Notice): [text: string, href: string] =>
  n.kind === "request"
    ? [`${n.name} wants to be friends`, "/groups"]
    : n.kind === "accepted"
      ? [`You and ${n.name} are now friends`, "/groups"]
      : n.kind === "joined"
        ? [`${n.name} joined ${n.group?.name ?? "your group"}`, n.group ? `/groups/${n.group.id}` : "/groups"]
        : ["Your feedback has a reply", `/settings/feedback#${n.name}`];

/** Shows news the moment it happens, while the app is on screen. Telegram
 *  covers the rest of the time. */
export function useLive(on: boolean) {
  const qc = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    if (!on) return;
    let source: EventSource | null = null;
    // Some networks hold a stream back until it ends, so look now and then too.
    const timer = setInterval(() => document.visibilityState === "visible" && void look(), 20_000);
    const look = async () => {
      const before = qc.getQueryData<Notice[]>(KEY);
      const now = await api<Notice[]>("/api/social?notices").catch(() => null);
      if (!now) return;
      qc.setQueryData(KEY, now);
      // Friends, requests and group pages all changed with it.
      void qc.invalidateQueries({ queryKey: ["social"] });
      if (!before) return;
      const had = new Set(before.map((n) => n.id + n.at));
      const prefs = qc.getQueryData<UserSettings | null>(["user-settings"])?.notify_prefs;
      for (const n of now.filter((x) => x.isNew && wants(prefs, "app", x.kind) && !had.has(x.id + x.at)).slice(0, 3)) {
        const [text, href] = said(n);
        toast(text, { id: n.id, duration: 8000, action: { label: "Open", onClick: () => router.push(href) } });
      }
    };
    // Phones freeze hidden pages anyway, so the connection closes with them.
    const follow = () => {
      if (document.visibilityState === "hidden") {
        source?.close();
        source = null;
      } else if (!source) {
        source = new EventSource("/api/social/live");
        source.onmessage = () => void look();
      }
    };
    follow();
    document.addEventListener("visibilitychange", follow);
    return () => {
      document.removeEventListener("visibilitychange", follow);
      clearInterval(timer);
      source?.close();
    };
  }, [on, qc, router]);
}
