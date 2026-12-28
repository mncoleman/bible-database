"use client";

import { useState } from "react";
import { DateInput } from "@/components/date-input";
import { NumberSelect } from "@/components/number-select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import Bible from "@/lib/bible/bible";
import { todayString } from "@/lib/bible/date-helpers";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (entry: {
    date: string;
    start_verse_id: number;
    end_verse_id: number;
  }) => void;
  initialValues?: {
    date: string;
    start_verse_id: number;
    end_verse_id: number;
  };
  isLoading?: boolean;
  hideDate?: boolean;
  /** Changing an existing entry, rather than logging a new one. */
  editing?: boolean;
};

function parseInitialValues(initialValues?: Props["initialValues"]) {
  if (initialValues?.start_verse_id && initialValues?.end_verse_id) {
    const start = Bible.parseVerseId(initialValues.start_verse_id);
    const end = Bible.parseVerseId(initialValues.end_verse_id);
    return {
      date: initialValues.date,
      bookIndex: start.book,
      startChapter: start.chapter,
      startVerse: start.verse,
      endChapter: end.chapter,
      endVerse: end.verse,
    };
  }
  return {
    date: initialValues?.date ?? todayString(),
    bookIndex: 0,
    startChapter: 0,
    startVerse: 0,
    endChapter: 0,
    endVerse: 0,
  };
}

// Inner form that derives initial state from props on mount
function LogEntryFormInner({
  onOpenChange,
  onSubmit,
  initialValues,
  isLoading,
  hideDate,
  editing,
}: Omit<Props, "open">) {
  const init = parseInitialValues(initialValues);
  const [date, setDate] = useState(init.date);
  const [bookIndex, setBookIndex] = useState(init.bookIndex);
  const [startChapter, setStartChapter] = useState(init.startChapter);
  const [startVerse, setStartVerse] = useState(init.startVerse);
  const [endChapter, setEndChapter] = useState(init.endChapter);
  const [endVerse, setEndVerse] = useState(init.endVerse);

  const books = Bible.getBooks();
  const chapterCount = bookIndex ? Bible.getBookChapterCount(bookIndex) : 0;
  const startVerseCount =
    bookIndex && startChapter
      ? Bible.getChapterVerseCount(bookIndex, startChapter)
      : 0;
  const endVerseCount =
    bookIndex && endChapter
      ? Bible.getChapterVerseCount(bookIndex, endChapter)
      : 0;

  const handleBookChange = (value: string) => {
    const idx = parseInt(value);
    setBookIndex(idx);
    setStartChapter(1);
    setStartVerse(1);
    const chapters = Bible.getBookChapterCount(idx);
    setEndChapter(chapters > 0 ? 1 : 0);
    const verses = Bible.getChapterVerseCount(idx, 1);
    setEndVerse(verses);
  };

  const handleStartChapterChange = (value: string) => {
    const ch = parseInt(value);
    setStartChapter(ch);
    setStartVerse(1);
    if (ch > endChapter) {
      setEndChapter(ch);
      setEndVerse(Bible.getChapterVerseCount(bookIndex, ch));
    }
  };

  const handleEndChapterChange = (value: string) => {
    const ch = parseInt(value);
    setEndChapter(ch);
    setEndVerse(Bible.getChapterVerseCount(bookIndex, ch));
  };

  const backwards = startChapter > 0 && startChapter === endChapter && startVerse > endVerse;
  const canSubmit =
    !backwards &&
    bookIndex > 0 &&
    startChapter > 0 &&
    startVerse > 0 &&
    endChapter > 0 &&
    endVerse > 0 &&
    date;

  const handleSubmit = () => {
    if (!canSubmit) return;
    const start_verse_id = Bible.makeVerseId(
      bookIndex,
      startChapter,
      startVerse
    );
    const end_verse_id = Bible.makeVerseId(bookIndex, endChapter, endVerse);
    if (!Bible.validateRange(start_verse_id, end_verse_id)) return;
    onSubmit({ date, start_verse_id, end_verse_id });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {editing ? "Edit Reading" : "Log Reading"}
        </DialogTitle>
      </DialogHeader>

      <div className="grid gap-4 py-4">
        {!hideDate && (
          <div className="grid gap-2">
            <Label htmlFor="date">Date</Label>
            <DateInput id="date" value={date} onChange={setDate} />
          </div>
        )}

        <div className="grid gap-2">
          <Label htmlFor="book">Book</Label>
          <Select
            value={bookIndex ? String(bookIndex) : ""}
            onValueChange={handleBookChange}
          >
            <SelectTrigger id="book" className="w-full">
              <SelectValue placeholder="Select book" />
            </SelectTrigger>
            <SelectContent>
              {books.map((book) => (
                <SelectItem
                  key={book.bibleOrder}
                  value={String(book.bibleOrder)}
                >
                  {book.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {bookIndex > 0 && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="startChapter">Start Chapter</Label>
                <NumberSelect
                  id="startChapter"
                  value={startChapter}
                  onChange={handleStartChapterChange}
                  to={chapterCount}
                  placeholder="Ch."
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="startVerse">Start Verse</Label>
                <NumberSelect
                  id="startVerse"
                  value={startVerse}
                  onChange={(v) => setStartVerse(parseInt(v))}
                  to={startVerseCount}
                  placeholder="Vs."
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="endChapter">End Chapter</Label>
                <NumberSelect
                  id="endChapter"
                  value={endChapter}
                  onChange={handleEndChapterChange}
                  from={startChapter}
                  to={chapterCount}
                  placeholder="Ch."
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="endVerse">End Verse</Label>
                <NumberSelect
                  id="endVerse"
                  value={endVerse}
                  onChange={(v) => setEndVerse(parseInt(v))}
                  to={endVerseCount}
                  placeholder="Vs."
                />
              </div>
            </div>
          </>
        )}
        {backwards && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            The end verse comes before the start verse.
          </p>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} disabled={!canSubmit || isLoading}>
          {isLoading ? "Saving..." : editing ? "Update" : "Log Reading"}
        </Button>
      </DialogFooter>
    </>
  );
}

// Outer wrapper: key forces remount when dialog opens or initialValues change
export function LogEntryForm({
  open,
  onOpenChange,
  onSubmit,
  initialValues,
  isLoading,
  hideDate,
  editing,
}: Props) {
  const formKey = open
    ? `${initialValues?.start_verse_id ?? "new"}-${initialValues?.end_verse_id ?? "new"}`
    : "closed";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <LogEntryFormInner
          key={formKey}
          onOpenChange={onOpenChange}
          onSubmit={onSubmit}
          initialValues={initialValues}
          isLoading={isLoading}
          hideDate={hideDate}
          editing={editing}
        />
      </DialogContent>
    </Dialog>
  );
}
