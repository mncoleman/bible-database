"use client";

import { useState } from "react";
import { ChevronLeft, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { field, textButton } from "@/components/simple/classes";
import { BigButton, List, Row, Segmented, Sheet } from "@/components/simple/ui";
import { Input } from "@/components/ui/input";
import { useCreateLogEntry, useDeleteLogEntry } from "@/hooks/use-log-entries";
import Bible from "@/lib/bible/bible";
import { chaptersIn, find, range } from "@/lib/plan/find";
import { BOOK_START, bookName, count, entriesFor, runText, toIso } from "@/lib/plan/plan";
import { cn } from "@/lib/utils";

/** Logs anything they've read, in the plan or not: a book, then its chapters. */
export function LogReading({ today }: { today: number }) {
  const [open, setOpen] = useState(false);
  // Kept here, so saving and Undo carry on once the sheet is closed.
  const create = useCreateLogEntry();
  const remove = useDeleteLogEntry();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn(textButton, "shrink-0")}>
        <Plus aria-hidden className="h-4 w-4" /> Log reading
      </button>
      {open && <LogSheet today={today} create={create} remove={remove} onClose={() => setOpen(false)} />}
    </>
  );
}

function LogSheet({
  today,
  create,
  remove,
  onClose,
}: {
  today: number;
  create: ReturnType<typeof useCreateLogEntry>;
  remove: ReturnType<typeof useDeleteLogEntry>;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [book, setBook] = useState<number | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());
  const [when, setWhen] = useState<"today" | "yesterday">("today");
  const found = q.trim() ? find(q) : null;

  const log = async (chapters: number[]) => {
    onClose();
    const entries = entriesFor(chapters, toIso(when === "today" ? today : today - 1));
    try {
      const saved = await Promise.all(entries.map((e) => create.mutateAsync(e)));
      toast.success(`${entries.map((e) => Bible.displayVerseRange(e.start_verse_id, e.end_verse_id)).join(", ")} logged`, {
        duration: 6000,
        action: { label: "Undo", onClick: () => saved.forEach((e) => remove.mutate(e.id, { onError: (x) => toast.error(x.message) })) },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't save. Please try again.");
    }
  };
  const choose = (b: number) => {
    setBook(b);
    // A one-chapter book has nothing to choose.
    setPicked(new Set(chaptersIn(b) === 1 ? [BOOK_START[b]] : []));
  };

  if (book === null) {
    return (
      <Sheet calm open onClose={onClose} title="What did you read?">
        <div className="relative">
          <Search aria-hidden className="absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" autoComplete="off" autoCorrect="off" aria-label="Find a book or chapter" placeholder="Try John 3" className={cn(field, "pl-12")} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {found && !found.books.length ? (
          <p className="py-6 text-center text-muted-foreground">No book by that name.</p>
        ) : (
          <List>
            {found?.chapter != null && (
              <Row label={<b>{runText({ a: found.chapter, z: found.chapter })}</b>} value="Log" trail={null} onClick={() => void log([found.chapter!])} />
            )}
            {(found?.books ?? range(0, 65)).map((b) => <Row key={b} label={bookName(b)} onClick={() => choose(b)} />)}
          </List>
        )}
      </Sheet>
    );
  }

  const chapters = range(BOOK_START[book], BOOK_START[book] + chaptersIn(book) - 1);
  return (
    <Sheet calm open onClose={onClose} title={bookName(book)}>
      <button type="button" onClick={() => setBook(null)} className="-mt-3 -ml-1.5 inline-flex h-11 items-center gap-0.5 rounded-full pr-3 whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <ChevronLeft aria-hidden className="h-5 w-5" /> All books
      </button>
      <div role="group" aria-label="Chapters" className="grid grid-cols-5 gap-2 sm:grid-cols-6">
        {chapters.map((x, i) => (
          <button
            key={x}
            type="button"
            aria-label={runText({ a: x, z: x })}
            aria-pressed={picked.has(x)}
            onClick={() => {
              const next = new Set(picked);
              if (!next.delete(x)) next.add(x);
              setPicked(next);
            }}
            className={cn(
              "h-12 rounded-xl font-medium tabular-nums outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
              picked.has(x) ? "bg-primary text-primary-foreground" : "bg-card shadow-(--card-shadow) active:bg-muted"
            )}
          >
            {i + 1}
          </button>
        ))}
      </div>
      {/* Stays in reach under a long book. */}
      <div className="sticky bottom-[calc(-1*var(--foot))] -mx-5 -mb-(--foot) space-y-3 bg-background px-5 pt-3 pb-(--foot) [--foot:max(1.5rem,env(safe-area-inset-bottom))]">
        <Segmented label="Day" value={when} options={[{ value: "today", label: "Today" }, { value: "yesterday", label: "Yesterday" }]} onChange={setWhen} />
        <BigButton disabled={!picked.size} onClick={() => void log([...picked].sort((a, b) => a - b))}>
          {picked.size ? `Log ${count(picked.size, "chapter")}` : "Choose chapters"}
        </BigButton>
      </div>
    </Sheet>
  );
}
