"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { field } from "@/components/simple/classes";
import { Choice, List } from "@/components/simple/ui";
import { Input } from "@/components/ui/input";
import type { ReadingPreferences } from "@/hooks/use-reading-preferences";
import { bibleVersionLabels, type BibleVersion } from "@/lib/bible/bible-apps";
import { TRANSLATIONS } from "@/lib/read/translations";
import { cn } from "@/lib/utils";

/** The ones that open in the app they chose, found by name or letters like "esv". */
export function TranslationChoices({ prefs, busy, save }: { prefs: ReadingPreferences; busy: boolean; save: (changes: Partial<ReadingPreferences>) => void }) {
  const [typed, setTyped] = useState("");
  const all =
    prefs.app === "BIBLETRACKER"
      ? TRANSLATIONS.map((t) => ({ key: t.id, short: t.short, name: t.name, on: prefs.translation === t.id, pick: () => save({ translation: t.id }) }))
      : (Object.keys(bibleVersionLabels) as BibleVersion[]).map((v) => ({ key: v, short: v, name: bibleVersionLabels[v], on: prefs.version === v, pick: () => save({ version: v }) }));
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  const found = all.filter((t) => words.every((w) => `${t.short} ${t.name}`.toLowerCase().includes(w)));
  return (
    <>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" aria-label="Search translations" placeholder="Search translations" autoComplete="off" autoCorrect="off" value={typed} onChange={(e) => setTyped(e.target.value)} className={cn(field, "pl-12")} />
      </div>
      {/* Keeps its height, so the sheet doesn't jump while typing. */}
      <div aria-live="polite" className="min-h-72">
        {found.length ? (
          <List>
            {found.map((t) => <Choice key={t.key} on={t.on} label={t.short} note={t.name} disabled={busy} onClick={t.pick} />)}
          </List>
        ) : (
          <p className="py-6 text-center text-muted-foreground">No translation matches that.</p>
        )}
      </div>
    </>
  );
}
