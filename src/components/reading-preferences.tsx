"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEditReadingPreferences } from "@/hooks/use-reading-preferences";
import { BibleApps, bibleAppLabels, BibleVersions, bibleVersionLabels, type BibleApp, type BibleVersion } from "@/lib/bible/bible-apps";
import { TRANSLATIONS } from "@/lib/read/translations";

const PART = { all: "", ot: " (Old Testament)", nt: " (New Testament)" };

export function ReadingPreferencesCard() {
  const { prefs, save, busy } = useEditReadingPreferences();
  return (
    <Card id="bible-preferences">
      <CardHeader>
        <CardTitle className="text-base">Bible Preferences</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2">
          <Label id="save-to">Save to</Label>
          <Tabs
            value={prefs.device ? "device" : "account"}
            onValueChange={(v) =>
              // A device starts from what it was already using.
              !busy && save(v === "device" ? { ...prefs, device: true } : { device: false })
            }
          >
            <TabsList aria-labelledby="save-to">
              <TabsTrigger value="account">Account</TabsTrigger>
              <TabsTrigger value="device">This device</TabsTrigger>
            </TabsList>
          </Tabs>
          <p className="text-xs text-muted-foreground">
            {prefs.device
              ? "Only this device uses these. Your other devices keep their own."
              : "Used on all your devices, except any set to save their own."}
          </p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="bibleApp">Open chapters in</Label>
          <Select value={prefs.app} onValueChange={(v) => v && save({ app: v as BibleApp })} disabled={busy}>
            <SelectTrigger id="bibleApp">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(BibleApps) as BibleApp[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {bibleAppLabels[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="bibleVersion">Translation</Label>
          {prefs.app === "BIBLETRACKER" ? (
            // Only the ones that open here. The rest go to Bible Gateway.
            <Select value={prefs.translation} onValueChange={(v) => v && save({ translation: v })} disabled={busy}>
              <SelectTrigger id="bibleVersion">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TRANSLATIONS.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                    {PART[t.covers]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Select value={prefs.version} onValueChange={(v) => v && save({ version: v as BibleVersion })} disabled={busy}>
              <SelectTrigger id="bibleVersion">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(BibleVersions) as BibleVersion[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {bibleVersionLabels[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
