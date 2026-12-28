"use client";

import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useLogEntries } from "@/hooks/use-log-entries";
import { useMe } from "@/hooks/use-me";
import { useUserSettings } from "@/hooks/use-user-settings";

export const TRACKER_PAGES = ["/today", "/books", "/checklist", "/calendar", "/progress", "/metrics"];

/** Without this, a failed load looks like an empty reading log. */
export function LoadError() {
  const pathname = usePathname();
  const onTracker = TRACKER_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const qc = useQueryClient();
  const me = useMe();
  const entries = useLogEntries(onTracker);
  const settings = useUserSettings();
  const failed = [me, entries, settings].some((q) => q.isError && q.data === undefined);
  if (!onTracker || !failed) return null;
  return (
    <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4 text-sm">
      <p>Your reading log didn&apos;t load, so the numbers below aren&apos;t right.</p>
      <Button variant="outline" size="sm" onClick={() => void qc.invalidateQueries()}>
        Try again
      </Button>
    </div>
  );
}
