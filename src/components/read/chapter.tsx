import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, } from "lucide-react";
import { PreferencesLink } from "@/components/read/preferences-link";
import { ReferencesToggle } from "@/components/read/references-toggle";
import { RelatedPassages } from "@/components/read/related-passages";
import { TranslationPicker } from "@/components/read/translation-picker";
import { VerseTarget } from "@/components/read/verse-target";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { DEVICE_COOKIE } from "@/lib/read/preferences";
import { formatRef, getBook, neighbors, readHref, type Ref } from "@/lib/read/books";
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

function Step({ to, dir, inDialog }: { to: Ref | null; dir: "prev" | "next"; inDialog: boolean }) {
  if (!to) return <span />;
  return (
    <a
      href={readHref(to)}
      data-full-page={inDialog ? undefined : ""}
      className="inline-flex items-center gap-1 py-2 text-sm text-muted-foreground hover:text-foreground"
    >
      {dir === "prev" && <ChevronLeft className="h-4 w-4" />}
      {formatRef(to)}
      {dir === "next" && <ChevronRight className="h-4 w-4" />}
    </a>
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

/** One chapter, as a page or inside the reader window. */
export async function Chapter({ params, searchParams, inDialog = false }: ChapterProps & { inDialog?: boolean }) {
  const { book, chapter, label } = await resolveChapter(params);
  const { t: asked } = await searchParams;
  const jar = await cookies();
  const referencesHidden = jar.get(REFERENCES_COOKIE)?.value === "hidden";
  const chosen =
    getTranslation(typeof asked === "string" ? asked.toLowerCase() : undefined) ??
    (await accountTranslation(jar.has(DEVICE_COOKIE))) ??
    getTranslation(jar.get(TRANSLATION_COOKIE)?.value) ??
    KJV;

  const own = await loadChapter(chosen, book, chapter);
  const t = own ? chosen : KJV;
  const verses = own ?? (await loadChapter(KJV, book, chapter)) ?? [];
  const related = await loadCrossReferences(book);
  const { prev, next } = neighbors(book, chapter);

  return (
    <article
      data-references={referencesHidden ? "hidden" : "shown"}
      className="group/reader mx-auto max-w-3xl space-y-8 data-[references=hidden]:[&_[data-reference]]:hidden"
    >
      <header className="space-y-3 border-b pb-6">
        {!inDialog && (
          <div className="flex min-h-8 items-center justify-between gap-3">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <Link href="/read" className="hover:text-foreground">Bible</Link>
              <span aria-hidden>/</span>
              <Link href={`/read#${book.id}`} className="hover:text-foreground">{book.name}</Link>
            </nav>
            <PreferencesLink />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{label}</h1>
          <div className="flex items-center gap-1">
            <ReferencesToggle initiallyHidden={referencesHidden} />
            <TranslationPicker
              current={{ id: t.id, short: t.short, name: t.name }}
              here={TRANSLATIONS.filter((x) => hasBook(x, book)).map(({ id, short, name }) => ({ id, short, name }))}
              gateway={gatewayLinks(book, chapter)}
              inDialog={inDialog}
            />
          </div>
        </div>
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

      <div className="space-y-5 group-data-[references=hidden]/reader:space-y-1">
        {verses.map((text, i) => (
          <div
            key={i}
            // The page underneath may show the same verse, and ids must be unique.
            id={inDialog ? undefined : `v${i + 1}`}
            data-verse={i + 1}
            className="-mx-3 scroll-mt-20 rounded-lg px-3 py-1 data-selected:bg-sky-500/15 target:bg-sky-500/15"
          >
            <p className="leading-relaxed">
              <sup className="mr-1.5 text-xs font-semibold text-muted-foreground">{i + 1}</sup>
              {text ?? <em className="text-muted-foreground">Not a separate verse in this translation.</em>}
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

      <nav aria-label="Chapters" className="flex items-center justify-between border-t pt-4">
        <Step to={prev} dir="prev" inDialog={inDialog} />
        <Step to={next} dir="next" inDialog={inDialog} />
      </nav>
      <Credits t={t} />
    </article>
  );
}
