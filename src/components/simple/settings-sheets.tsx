"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ColorPicker } from "@/components/color-picker";
import { useUpdateUserSettings } from "@/hooks/use-user-settings";
import type { UserSettings } from "@/lib/types";

const COLORS = {
  Light: [
    { key: "primary_light", label: "Primary", usual: "0 0% 9%" },
    { key: "accent_light", label: "Accent", usual: "0 0% 96.1%" },
    { key: "chart_light", label: "Charts and goal line", usual: "12 76% 61%" },
  ],
  Dark: [
    { key: "primary_dark", label: "Primary", usual: "0 0% 98%" },
    { key: "accent_dark", label: "Accent", usual: "0 0% 14.9%" },
    { key: "chart_dark", label: "Charts and goal line", usual: "220 70% 50%" },
  ],
} as const;
type Key = (typeof COLORS)[keyof typeof COLORS][number]["key"];
type Colors = Partial<Record<Key, string>>;

/** The app's colors for light and dark mode, saved as they're picked. */
export function ColorChoices({ settings }: { settings: UserSettings }) {
  const { mutate } = useUpdateUserSettings();
  const [picked, setPicked] = useState<Colors>({});
  const waiting = useRef<{ colors: Colors; timer?: ReturnType<typeof setTimeout> }>({ colors: {} });
  const send = useRef(() => {});
  useEffect(() => {
    send.current = () => {
      const { colors, timer } = waiting.current;
      clearTimeout(timer);
      waiting.current = { colors: {} };
      if (Object.keys(colors).length) mutate(colors, { onError: (e) => toast.error(e.message) });
    };
  }, [mutate]);
  // Closing the sheet right after picking still saves.
  useEffect(() => () => send.current(), []);
  const pick = useCallback((key: Key, value: string) => {
    setPicked((p) => ({ ...p, [key]: value }));
    clearTimeout(waiting.current.timer);
    waiting.current.colors[key] = value;
    waiting.current.timer = setTimeout(() => send.current(), 600);
  }, []);
  return Object.entries(COLORS).map(([mode, list]) => (
    <section key={mode} className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight">{mode} mode</h2>
      {list.map((c) => (
        <ColorPicker key={c.key} label={c.label} value={picked[c.key] ?? settings[c.key] ?? c.usual} defaultValue={c.usual} onChange={(v) => pick(c.key, v)} />
      ))}
    </section>
  ));
}

const INSTALL = [
  { on: "iPhone or iPad", steps: ["Open this site in Safari", "Tap Share", "Tap Add to Home Screen, then Add"] },
  { on: "Android", steps: ["Open this site in Chrome", "Tap the three dots", "Tap Add to Home screen or Install app"] },
  { on: "Computer, in Chrome or Edge", steps: ["Click the install icon in the address bar", "Click Install"] },
];

export const InstallSteps = () =>
  INSTALL.map((i) => (
    <section key={i.on} className="space-y-1.5">
      <h2 className="font-semibold">{i.on}</h2>
      <ol className="list-inside list-decimal space-y-1 text-muted-foreground">
        {i.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </section>
  ));
