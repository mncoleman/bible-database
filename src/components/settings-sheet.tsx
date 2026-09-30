"use client";

import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useUserSettings } from "@/hooks/use-user-settings";

// The sheet is mounted in the root layout on every page, but its form (tabs,
// selects, color picker, date-fns, bible lib) is only needed once opened.
// Load it on demand so it stays out of every route's first-load JS. The chunk
// is in the SW precache, so opening the sheet offline still works.
const loadSettingsForm = () => import("@/components/settings-form");
const SettingsForm = dynamic(
  () => loadSettingsForm().then((m) => m.SettingsForm),
  {
    ssr: false,
    loading: () => (
      <p className="text-muted-foreground text-sm">Loading...</p>
    ),
  }
);

export function SettingsSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: settings, isLoading } = useUserSettings();

  // Warm the form chunk once the browser is idle after hydration so the first
  // open renders instantly (no "Loading..." flash) without it being first-load JS.
  useEffect(() => {
    const warm = () => loadSettingsForm().catch(() => {});
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(warm);
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(warm, 1500);
    return () => clearTimeout(t);
  }, []);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-lg overflow-y-auto p-0"
      >
        <SheetTitle className="sr-only">Settings</SheetTitle>
        <SheetDescription className="sr-only">
          App settings and preferences
        </SheetDescription>
        <div className="p-6">
          {isLoading ? (
            <p className="text-muted-foreground text-sm">Loading...</p>
          ) : settings ? (
            <SettingsForm key={settings.id} settings={settings} />
          ) : (
            <p className="text-muted-foreground text-sm">
              No settings found.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
