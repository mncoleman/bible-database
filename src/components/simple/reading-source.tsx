"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, SlidersHorizontal } from "lucide-react";
import { InfoTip } from "@/components/simple/info-tip";
import { Choice, List, Segmented, Sheet } from "@/components/simple/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMe } from "@/hooks/use-me";
import { useEditReadingPreferences, useReadingPreferences, type ReadingPreferences } from "@/hooks/use-reading-preferences";
import { bibleAppLabels, bibleVersionLabels, type BibleApp, type BibleVersion } from "@/lib/bible/bible-apps";
import { getTranslation, TRANSLATIONS } from "@/lib/read/translations";

const appName = (a: BibleApp) => (a === "BIBLETRACKER" ? "This app" : bibleAppLabels[a]);

type Save = (changes: Partial<ReadingPreferences>) => void;

export const AppChoices = ({ prefs, busy, save }: { prefs: ReadingPreferences; busy: boolean; save: Save }) => (
  <List title="Open chapters in">
    {(Object.keys(bibleAppLabels) as BibleApp[]).map((a) => (
      <Choice key={a} on={prefs.app === a} label={appName(a)} disabled={busy} onClick={() => save({ app: a })} />
    ))}
  </List>
);

/** The ones that open in the app they chose, found by name or letters like "esv". */
export function TranslationChoices({ prefs, busy, save }: { prefs: ReadingPreferences; busy: boolean; save: Save }) {
  const [typed, setTyped] = useState("");
  const all =
    prefs.app === "BIBLETRACKER"
      ? TRANSLATIONS.map((t) => ({ key: t.id, short: t.short, name: t.name, on: prefs.translation === t.id, pick: () => save({ translation: t.id }) }))
      : (Object.keys(bibleVersionLabels) as BibleVersion[]).map((v) => ({ key: v, short: v, name: bibleVersionLabels[v], on: prefs.version === v, pick: () => save({ version: v }) }));
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  const found = all.filter((t) => words.every((w) => `${t.short} ${t.name}`.toLowerCase().includes(w)));
  return (
    <section className="space-y-2.5">
      <div className="flex items-center gap-0.5">
        <h2 className="text-lg font-semibold tracking-tight">Translation</h2>
        <InfoTip label="About translations">
          Not all translations are available in-app. If you don&apos;t see the translation you are looking for, choose a
          different provider.
        </InfoTip>
      </div>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search translations"
          placeholder="Search translations"
          autoComplete="off"
          autoCorrect="off"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          className="h-11 pl-10 text-base"
        />
      </div>
      {/* Keeps its height, so the sheet doesn't jump while typing. */}
      <div aria-live="polite" className="min-h-64">
        {found.length ? (
          <List>
            {found.map((t) => (
              <Choice key={t.key} on={t.on} label={t.short} note={t.name} disabled={busy} onClick={t.pick} />
            ))}
          </List>
        ) : (
          <p className="py-6 text-center text-muted-foreground">No translation matches that.</p>
        )}
      </div>
    </section>
  );
}

/** Which Bible chapters open in, changed without leaving the page. */
export function ReadingSource({ name = false }: { /** Says the translation on the button. */ name?: boolean }) {
  const { data: me } = useMe();
  const [open, setOpen] = useState(false);
  const { app, version, translation } = useReadingPreferences();
  if (!me) return null;
  const now = app === "BIBLETRACKER" ? (getTranslation(translation)?.short ?? "KJV") : version;
  return (
    <>
      <Button variant="outline" size={name ? "default" : "icon"} className="shrink-0" aria-label={`Reading preferences: ${now}, ${appName(app)}`} onClick={() => setOpen(true)}>
        <SlidersHorizontal className="h-4 w-4" />
        {name && now}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Reading preferences">
        <Options />
      </Sheet>
    </>
  );
}

function Options() {
  const router = useRouter();
  const reading = usePathname().startsWith("/read/");
  const { prefs, save, busy } = useEditReadingPreferences();
  const change: Save = (changes) =>
    save(changes, {
      onSuccess: () => {
        if (!reading) return;
        // A ?t= from a shared link would win over the new choice, so load without it.
        if (window.location.search) window.location.replace(window.location.pathname);
        else router.refresh();
      },
    });
  return (
    <>
      <AppChoices prefs={prefs} busy={busy} save={change} />
      <TranslationChoices prefs={prefs} busy={busy} save={change} />
      <section className="space-y-2">
        <h2 className="text-lg font-semibold tracking-tight">Save to</h2>
        <Segmented
          label="Save to"
          value={prefs.device ? "device" : "account"}
          options={[
            { value: "account", label: "Account" },
            { value: "device", label: "This device" },
          ]}
          // A device starts from what it was already using.
          onChange={(v) => !busy && change(v === "device" ? { ...prefs, device: true } : { device: false })}
        />
      </section>
    </>
  );
}
