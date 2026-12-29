"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { DateInput } from "@/components/date-input";
import { Pick } from "@/components/simple/pick";
import { BigButton, Sheet } from "@/components/simple/ui";
import { useCreateLogEntry, useDeleteLogEntry } from "@/hooks/use-log-entries";
import Bible from "@/lib/bible/bible";
import { range } from "@/lib/plan/find";
import { toIso } from "@/lib/plan/plan";

type Reading = { date: string; start_verse_id: number; end_verse_id: number };

const BOOKS = Bible.getBooks().map((b) => ({ value: b.bibleOrder, label: b.name }));
const numbers = (from: number, to: number) => range(from, to).map((n) => ({ value: n, label: String(n) }));

/** Logs anything they've read, in the plan or not. It's the tab of a TabbedSurface. */
export function LogReading({ today }: { today: number }) {
  const [open, setOpen] = useState(false);
  // Kept here, so saving and Undo carry on once the sheet is closed.
  const create = useCreateLogEntry();
  const remove = useDeleteLogEntry();
  const failed = { onError: (e: Error) => toast.error(e.message) };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex h-11 items-center gap-1.5 rounded-xl pr-5 pl-4 text-sm font-semibold whitespace-nowrap text-primary outline-none transition-opacity hover:opacity-75 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:opacity-60">
        <Plus aria-hidden className="h-4 w-4" /> Log reading
      </button>
      {open && (
        <LogForm
          date={toIso(today)}
          onClose={() => setOpen(false)}
          onSave={(entry) => {
            setOpen(false);
            create.mutate(entry, {
              ...failed,
              onSuccess: (saved) =>
                toast.success(`${Bible.displayVerseRange(entry.start_verse_id, entry.end_verse_id)} logged`, {
                  duration: 6000,
                  action: { label: "Undo", onClick: () => remove.mutate(saved.id, failed) },
                }),
            });
          }}
        />
      )}
    </>
  );
}

/** One short form: the day, the book and its chapters. Verses only if they ask. */
export function LogForm({
  date: day,
  dayFixed,
  entry,
  onSave,
  onClose,
}: {
  date: string;
  /** They already chose the day, on the calendar. */
  dayFixed?: boolean;
  /** The one being changed. */
  entry?: Reading;
  onSave: (entry: Reading) => void;
  onClose: () => void;
}) {
  const was = entry && { a: Bible.parseVerseId(entry.start_verse_id), z: Bible.parseVerseId(entry.end_verse_id) };
  const [date, setDate] = useState(day);
  const [book, setBook] = useState(was?.a.book ?? 0);
  const [from, setFrom] = useState(was?.a.chapter ?? 1);
  const [to, setTo] = useState(was?.z.chapter ?? 1);
  const [verseFrom, setVerseFrom] = useState(was?.a.verse ?? 1);
  // Null is the end of the chapter, whichever one that is.
  const [verseTo, setVerseTo] = useState<number | null>(
    was && was.z.verse < Bible.getChapterVerseCount(was.z.book, was.z.chapter) ? was.z.verse : null
  );
  const [verses, setVerses] = useState(verseFrom > 1 || verseTo !== null);

  const chapters = book ? Bible.getBookChapterCount(book) : 0;
  const last = book ? Bible.getChapterVerseCount(book, to) : 0;
  const end = verseTo ?? last;
  const backwards = book > 0 && from === to && verseFrom > end;

  return (
    <Sheet calm open onClose={onClose} title={entry ? "Change reading" : "Log reading"}>
      {!dayFixed && (
        <Field id="log-date" label="Date">
          <DateInput id="log-date" className="h-13 rounded-xl bg-(--glass-bg) px-4 text-base md:text-base dark:bg-(--glass-bg)" value={date} onChange={setDate} />
        </Field>
      )}
      <Field id="log-book" label="Book">
        <Pick
          id="log-book"
          value={book}
          options={BOOKS}
          placeholder="Select book"
          onChange={(b) => {
            setBook(b);
            setFrom(1);
            setTo(1);
            setVerseFrom(1);
            setVerseTo(null);
          }}
        />
      </Field>
      {chapters > 1 && (
        <div className="grid grid-cols-2 gap-3">
          <Field id="log-from" label="From chapter">
            <Pick
              id="log-from"
              value={from}
              options={numbers(1, chapters)}
              placeholder="Chapter"
              onChange={(c) => {
                setFrom(c);
                setVerseFrom(1);
                if (c > to) {
                  setTo(c);
                  setVerseTo(null);
                }
              }}
            />
          </Field>
          <Field id="log-to" label="To chapter">
            <Pick
              id="log-to"
              value={to}
              options={numbers(from, chapters)}
              placeholder="Chapter"
              onChange={(c) => {
                setTo(c);
                setVerseTo(null);
              }}
            />
          </Field>
        </div>
      )}
      {book > 0 &&
        (verses ? (
          <div className="grid grid-cols-2 gap-3">
            <Field id="log-verse-from" label="From verse">
              <Pick id="log-verse-from" value={verseFrom} options={numbers(1, Bible.getChapterVerseCount(book, from))} placeholder="Verse" onChange={setVerseFrom} />
            </Field>
            <Field id="log-verse-to" label="To verse">
              <Pick id="log-verse-to" value={end} options={numbers(1, last)} placeholder="Verse" onChange={setVerseTo} />
            </Field>
          </div>
        ) : (
          <button type="button" onClick={() => setVerses(true)} className="-mt-2 -mb-1 inline-flex h-11 items-center gap-1.5 rounded-full px-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <Plus aria-hidden className="h-4 w-4" /> Choose verses
          </button>
        ))}
      {backwards && <p role="alert" className="text-sm text-destructive">The last verse comes before the first.</p>}
      <BigButton
        disabled={!book || !date || backwards}
        onClick={() => onSave({ date, start_verse_id: Bible.makeVerseId(book, from, verseFrom), end_verse_id: Bible.makeVerseId(book, to, end) })}
      >
        {entry ? "Save" : "Log reading"}
      </BigButton>
    </Sheet>
  );
}

const Field = ({ id, label, children }: { id: string; label: string; children: React.ReactNode }) => (
  <div className="space-y-2">
    <label htmlFor={id} className="block text-sm font-medium">{label}</label>
    {children}
  </div>
);
