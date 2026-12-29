import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ReaderBar } from "@/components/read/reader-bar";
import { PreferencesLink } from "@/components/read/preferences-link";
import { ReferencesToggle } from "@/components/read/references-toggle";
import { RelatedPassages } from "@/components/read/related-passages";
import { TranslationPicker } from "@/components/read/translation-picker";
import { VerseTarget } from "@/components/read/verse-target";
import { BOOK_START } from "@/lib/plan/plan";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { DEVICE_COOKIE } from "@/lib/read/preferences";
import { formatRef, getBook } from "@/lib/read/books";
import { loadChapter, loadCrossReferences } from "@/lib/read/text";
import {
  gatewayLinks,
  getTranslation,
  hasBook,
  licenseUrl,
  REFERENCES_COOKIE,
  TRANSLATION_COOKIE,
  TRANSLATIONS,
  type Translation,
} from "@/lib/read/translations";

export type ChapterProps = {
  params: Promise<{ book: string; chapter: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
};

export const KJV = TRANSLATIONS[0];

export async function resolveChapter(params: ChapterProps["params"]) {
  const { book: id, chapter: raw } = await params;
  const book = getBook(id);
  const chapter = /^\d{1,3}$/.test(raw) ? Number(raw) : 0;
  if (!book || chapter < 1 || chapter > book.chapters) notFound();
  return { book, chapter, label: formatRef({ book: book.id, chapter }) };
}

function Credits({ t }: { t: Translation }) {
  const link = "underline underline-offset-2 hover:text-foreground";
  return (
    <footer className="space-y-1 border-t pt-6 text-xs text-muted-foreground">
      <p>
        {t.credit ? (
          <>
            <a href={t.credit.source} target="_blank" rel="noopener noreferrer" className={link}>{t.name}</a>{" "}
            {t.credit.holder}, licensed{" "}
            <a href={licenseUrl(t.credit.license)} target="_blank" rel="noopener noreferrer" className={link}>
              {t.credit.license}
            </a>
            . Headings and footnotes removed.
          </>
        ) : (
          <>{t.name}: public domain.</>
        )}
      </p>
      <p data-reference="">
        Related passages: Treasury of Scripture Knowledge via{" "}
        <a href="https://www.openbible.info/labs/cross-references/" target="_blank" rel="noopener noreferrer" className={link}>
          OpenBible.info
        </a>
        , licensed{" "}
        <a href={licenseUrl("CC BY 4.0")} target="_blank" rel="noopener noreferrer" className={link}>CC BY 4.0</a>
        , trimmed to the top 8 per verse.
      </p>
    </footer>
  );
}

/** What a signed-in reader saved, unless this device keeps its own. */
async function accountTranslation(deviceOnly: boolean) {
  const user = deviceOnly ? null : await getSessionUser();
  if (!user) return undefined;
  const { rows } = await db.query<{ t: string | null }>(
    "select reader_translation as t from user_settings where user_id = $1",
    [user.id]
  );
  return getTranslation(rows[0]?.t ?? undefined);
}

/** One chapter: the text, and a bar to finish it. */
export async function Chapter({ params, searchParams }: ChapterProps) {
  const { book, chapter, label } = await resolveChapter(params);
  const { t: asked } = await searchParams;
  const jar = await cookies();
  const referencesHidden = jar.get(REFERENCES_COOKIE)?.value !== "shown";
  const chosen =
    getTranslation(typeof asked === "string" ? asked.toLowerCase() : undefined) ??
    (await accountTranslation(jar.has(DEVICE_COOKIE))) ??
    getTranslation(jar.get(TRANSLATION_COOKIE)?.value) ??
    KJV;

  const own = await loadChapter(chosen, book, chapter);
  const t = own ? chosen : KJV;
  const verses = own ?? (await loadChapter(KJV, book, chapter)) ?? [];
  const related = await loadCrossReferences(book);

  return (
    <article
      data-references={referencesHidden ? "hidden" : "shown"}
      className="group/reader mx-auto max-w-2xl space-y-8 data-[references=hidden]:[&_[data-reference]]:hidden"
    >
      <header className="space-y-3">
        <div className="sticky top-0 z-30 -mx-5 -mt-2 flex h-14 lg:mt-0 items-center justify-between gap-3 bg-background/80 backdrop-blur-xl px-3 lg:mx-0 lg:px-0">
          <Link
            href={`/books/${book.index + 1}`}
            className="inline-flex h-11 min-w-0 items-center gap-0.5 pr-3 text-primary"
          >
            <ChevronLeft className="h-5 w-5 shrink-0" />
            <span className="truncate">{book.name}</span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <PreferencesLink />
            <TranslationPicker
              current={{ id: t.id, short: t.short, name: t.name }}
              here={TRANSLATIONS.filter((x) => hasBook(x, book)).map(({ id, short, name }) => ({ id, short, name }))}
              gateway={gatewayLinks(book, chapter)}
              inDialog={false}
            />
          </div>
        </div>
        <h1 className="pt-2 text-3xl font-bold tracking-tight">{label}</h1>
        {!own && (
          <p className="text-sm text-muted-foreground">
            The {chosen.name} doesn&apos;t have this chapter, so this is the King James Version.
          </p>
        )}
        {t.numbering && !book.newTestament && (
          <p className="text-sm text-muted-foreground">
            This translation numbers some psalms, chapters and verses differently from most Bibles.
          </p>
        )}
        <VerseTarget book={book.id} chapter={chapter} label={label} count={verses.length} />
      </header>

      <div className="space-y-5 text-[1.125rem] group-data-[references=hidden]/reader:space-y-0 group-data-[references=hidden]/reader:leading-[1.8]">
        {verses.map((text, i) => (
          <div
            key={i}
            id={`v${i + 1}`}
            data-verse={i + 1}
            className="scroll-mt-20 rounded-md py-1 group-data-[references=hidden]/reader:inline data-selected:bg-primary/15 target:bg-primary/15"
          >
            <p className="leading-[1.8] group-data-[references=hidden]/reader:inline">
              <sup className="mr-1.5 text-xs font-semibold text-muted-foreground">{i + 1}</sup>
              {text ?? <em className="text-muted-foreground">Not a separate verse in this translation.</em>}{" "}
            </p>
            <div data-reference="">
              <a
                href={`https://dkcoleman.com/bible?ref=${book.id}.${chapter}.${i + 1}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                View in cross referencer
              </a>
              <RelatedPassages targets={related[`${chapter}.${i + 1}`] ?? []} translation={t.id} />
            </div>
          </div>
        ))}
      </div>

      <div className="-ml-4">
        <ReferencesToggle initiallyHidden={referencesHidden} />
      </div>
      <Credits t={t} />
      <ReaderBar at={BOOK_START[book.index] + chapter - 1} />
    </article>
  );
}
