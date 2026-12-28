import { NextResponse, type NextRequest } from "next/server";
import { getBook, parseTarget } from "@/lib/read/books";
import { loadChapter } from "@/lib/read/text";
import { getTranslation } from "@/lib/read/translations";

const MAX_REFS = 8;
const MAX_VERSES = 2;

/** Short texts for the related passages: ?t=bsb&refs=Rom.8.28,Ps.1.1-3 */
export async function GET(request: NextRequest) {
  const t = getTranslation(request.nextUrl.searchParams.get("t") ?? undefined);
  const targets = (request.nextUrl.searchParams.get("refs") ?? "").split(",").slice(0, MAX_REFS);
  if (!t) return NextResponse.json({ error: "Unknown translation" }, { status: 400 });

  const texts: Record<string, string> = {};
  for (const target of targets) {
    const ref = parseTarget(target);
    if (!ref?.start) continue;
    const verses = await loadChapter(t, getBook(ref.book)!, ref.chapter);
    const last = ref.end ?? ref.start;
    const shown = (verses ?? [])
      .slice(ref.start - 1, Math.min(last, ref.start + MAX_VERSES - 1))
      .map((text, i) => text && (last > ref.start! ? `${ref.start! + i} ${text}` : text))
      .filter(Boolean);
    texts[target] = shown.length
      ? shown.join(" ") + (last >= ref.start + MAX_VERSES ? " …" : "")
      : `${t.numbering ? "Numbered differently" : "Not"} in the ${t.name}.`;
  }
  return NextResponse.json({ texts }, { headers: { "Cache-Control": "public, max-age=86400" } });
}
