"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { LogForm } from "@/components/simple/log-form";
import { BigButton, List, Row, Sheet } from "@/components/simple/ui";
import { useCreateLogEntry, useDeleteLogEntry, useUpdateLogEntry } from "@/hooks/use-log-entries";
import Bible from "@/lib/bible/bible";
import { shortDate, toIso } from "@/lib/plan/plan";
import type { LogEntry } from "@/lib/types";

/** What was read on one day, and a way to add or fix it. */
export function DaySheet({ at, today, entries, onClose }: { at: number; today: number; entries: LogEntry[]; onClose: () => void }) {
  const create = useCreateLogEntry();
  const update = useUpdateLogEntry();
  const remove = useDeleteLogEntry();
  const [form, setForm] = useState<LogEntry | "new" | null>(null);
  const date = toIso(at);
  const list = entries.filter((e) => e.date === date).sort((a, b) => a.start_verse_id - b.start_verse_id);
  const failed = { onError: (e: Error) => toast.error(e.message) };
  const icon = "flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40";
  return (
    <>
      <Sheet open={!form} onClose={onClose} title={at === today ? "Today" : shortDate(at, true)}>
        {list.length ? (
          <List>
            {list.map((e) => {
              const name = Bible.displayVerseRange(e.start_verse_id, e.end_verse_id);
              const saving = e.id.startsWith("temp-");
              return (
                <Row
                  key={e.id}
                  label={name}
                  trail={
                    <span className="flex shrink-0">
                      <button type="button" className={icon} disabled={saving} aria-label={`Change ${name}`} onClick={() => setForm(e)}><Pencil className="h-4 w-4" /></button>
                      <button type="button" className={icon} disabled={saving} aria-label={`Delete ${name}`} onClick={() => {
                        remove.mutate(e.id, {
                          ...failed,
                          onSuccess: () => toast.success(`${name} removed`, {
                            duration: 6000,
                            action: { label: "Undo", onClick: () => create.mutate({ date: e.date, start_verse_id: e.start_verse_id, end_verse_id: e.end_verse_id }, failed) },
                          }),
                        });
                      }}><Trash2 className="h-4 w-4" /></button>
                    </span>
                  }
                />
              );
            })}
          </List>
        ) : (
          <p className="px-1 text-muted-foreground">Nothing logged.</p>
        )}
        <BigButton onClick={() => setForm("new")}>Add reading</BigButton>
      </Sheet>
      {form && (
        <LogForm
          date={date}
          dayFixed
          entry={form === "new" ? undefined : form}
          onClose={() => setForm(null)}
          onSave={(entry) => {
            if (form === "new") create.mutate(entry, failed);
            else update.mutate({ id: form.id, ...entry }, failed);
            setForm(null);
          }}
        />
      )}
    </>
  );
}
