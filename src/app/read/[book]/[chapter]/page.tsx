import type { Metadata } from "next";
import { Chapter, KJV, resolveChapter, type ChapterProps } from "@/components/read/chapter";
import { readHref } from "@/lib/read/books";
import { loadChapter } from "@/lib/read/text";

export async function generateMetadata({ params }: ChapterProps): Promise<Metadata> {
  const { book, chapter, label } = await resolveChapter(params);
  const first = (await loadChapter(KJV, book, chapter))?.[0] ?? "";
  return {
    title: label,
    description: first.length > 150 ? `${first.slice(0, 147)}...` : first,
    alternates: { canonical: readHref({ book: book.id, chapter }) },
  };
}

export default function ChapterPage(props: ChapterProps) {
  return <Chapter {...props} />;
}
