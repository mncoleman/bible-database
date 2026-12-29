"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { TranslationChoices } from "@/components/simple/translation-choices";
import { Choice, List, Sheet } from "@/components/simple/ui";
import { Button } from "@/components/ui/button";
import { useEditReadingPreferences, useReadingPreferences } from "@/hooks/use-reading-preferences";
import { bibleAppLabels, type BibleApp } from "@/lib/bible/bible-apps";
import { getTranslation } from "@/lib/read/translations";

/** The translation, and a tap to change it or the app chapters open in. */
export function ReadingSource() {
  const [open, setOpen] = useState(false);
  const prefs = useReadingPreferences();
  const { save, busy } = useEditReadingPreferences();
  const name = prefs.app === "BIBLETRACKER" ? getTranslation(prefs.translation)?.short : prefs.version;
  return (
    <>
      <Button variant="outline" aria-label={`Reading preferences, ${name}`} onClick={() => setOpen(true)}>
        <SlidersHorizontal className="h-4 w-4" /> {name}
      </Button>
      <Sheet calm open={open} onClose={() => setOpen(false)} title="Reading preferences">
        <List title="Read in">
          {(Object.keys(bibleAppLabels) as BibleApp[]).map((a) => (
            <Choice key={a} on={prefs.app === a} label={a === "BIBLETRACKER" ? "This app" : bibleAppLabels[a]} disabled={busy} onClick={() => save({ app: a })} />
          ))}
        </List>
        <h2 className="text-lg font-semibold tracking-tight">Translation</h2>
        <TranslationChoices prefs={prefs} busy={busy} save={save} />
      </Sheet>
    </>
  );
}
