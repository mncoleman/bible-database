"use client";

import { SettingsForm } from "@/components/settings-form";
import { useUserSettings } from "@/hooks/use-user-settings";

export default function ReadingSettingsPage() {
  const { data: settings, isLoading } = useUserSettings();
  if (!settings) return <p className="text-sm text-muted-foreground">{isLoading ? "Loading…" : "Your settings didn't load."}</p>;
  return <SettingsForm key={settings.id} settings={settings} />;
}
