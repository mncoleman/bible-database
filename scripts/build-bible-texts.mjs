// Builds data/bible/<translation>/<Book>.json.br for the reader at /read.
//
//   node scripts/build-bible-texts.mjs <cacheDir> <mncoleman checkout>
//
// KJV and WEB come from the mncoleman.com repo (public/bible-data), where the
// reader used to live. Everything else comes from bible.helloao.org, which
// repackages ebible.org and berean.bible. Only public-domain, CC BY and CC BY-SA
// texts belong here; the rest are linked to Bible Gateway instead. Headings and
// footnotes are dropped. Left out on purpose: eng_ev (an unfinished draft, with
// emojis and editing marks in the verses), AAB (a public draft) and eng_t4t (full of translators' codes). Each file is an array of chapters, each an array of
// verse strings (null where the translation has no such verse).
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const [cacheDir, site] = process.argv.slice(2);
if (!cacheDir || !site) throw new Error("usage: build-bible-texts.mjs <cacheDir> <mncoleman checkout>");
const OUT = path.join(import.meta.dirname, "../data/bible");

// our id -> helloao id
const SOURCES = {
  bsb: "BSB", msb: "eng_msb", asv: "eng_asv", asvbt: "eng_abt", rv: "eng_rv5", gnv: "eng_gnv",
  ylt: "eng_ylt", dby: "eng_dby", bbe: "eng_bbe", wbs: "eng_wbs", cpb: "eng_cpb", dra: "eng_dra",
  lsv: "eng_lsv", fbv: "eng_fbv", ulb: "eng_ulb",
  ojb: "eng_ojb", wmb: "eng_wmb", webbe: "eng_webpb", jps: "eng_jps", lee: "eng_lee",
  tnt: "eng_tnt", tcent: "eng_tce", f35: "eng_f35", noy: "eng_noy", bre: "eng_bre",
};

const USFM =
  "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");
const OSIS =
  "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split(" ");

const clean = (s) =>
  s
    // Line marks (LSV), footnote marks (BBE, Darby, Leeser), stray braces (Noyes).
    .replace(/[¶|*•°{}]/g, " ")
    // Hebrew verse numbers in the Jewish Bibles, such as "(3-1)" or "(5:27)".
    .replace(/\(\d+[-:]\d+\)/g, " ")
    .replace(/`/g, "’")
    .replace(/\s+/g, " ")
    .replace(/ ([,.;:!?”)\]])/g, "$1")
    .replace(/ ’(?![A-Za-z])/g, "’")
    .replace(/([“‘([]) /g, "$1")
    .trim();

const verseText = (content) =>
  clean(content.map((c) => (typeof c === "string" ? c : (c.text ?? " "))).join(" "));

function write(id, book, chapters) {
  const dir = path.join(OUT, id);
  fs.mkdirSync(dir, { recursive: true });
  const raw = Buffer.from(JSON.stringify(chapters));
  fs.writeFileSync(
    path.join(dir, `${book}.json.br`),
    zlib.brotliCompressSync(raw, {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 10, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length },
    })
  );
}

for (const id of ["kjv", "web"]) {
  for (const book of OSIS) {
    const file = path.join(site, "public/bible-data", id, `${book}.json`);
    write(id, book, JSON.parse(fs.readFileSync(file, "utf8")).chapters);
  }
}

async function load(remote) {
  const file = path.join(cacheDir, `${remote}.json`);
  if (!fs.existsSync(file)) {
    const res = await fetch(`https://bible.helloao.org/api/${remote}/complete.json`);
    if (!res.ok) throw new Error(`${remote}: ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

for (const [id, remote] of Object.entries(SOURCES)) {
  const data = await load(remote);
  // Brenton keeps Ezra and Nehemiah together as one 23-chapter book.
  const ezra = data.books.find((b) => b.id === "EZR");
  if (ezra?.chapters.length === 23) {
    data.books.push({
      id: "NEH",
      chapters: ezra.chapters.splice(10).map(({ chapter }) => ({ chapter: { ...chapter, number: chapter.number - 10 } })),
    });
  }
  const books = [];
  let verses = 0;
  for (const b of data.books) {
    const i = USFM.indexOf(b.id);
    if (i < 0) continue; // apocrypha
    const chapters = [];
    for (const { chapter } of b.chapters) {
      const out = [];
      for (const c of chapter.content) {
        if (c.type !== "verse") continue;
        const text = verseText(c.content);
        // A verse split in two by a heading arrives twice.
        if (text) out[c.number - 1] = out[c.number - 1] ? `${out[c.number - 1]} ${text}` : text;
      }
      chapters[chapter.number - 1] = Array.from(out, (t) => t ?? null);
    }
    const full = Array.from(chapters, (c) => c ?? []);
    verses += full.flat().filter(Boolean).length;
    write(id, OSIS[i], full);
    books.push(OSIS[i]);
  }
  const missing = OSIS.filter((b) => !books.includes(b));
  console.log(id, books.length, "books", verses, "verses", JSON.stringify(data.translation.license ?? null),
    missing.length && missing.length < 40 ? `missing: ${missing.join(" ")}` : "");
}
