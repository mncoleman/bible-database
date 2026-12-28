import type { Book } from "./books";

type Covers = "all" | "ot" | "nt";

const LICENSES = {
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
} as const;

export type Translation = {
  id: string;
  short: string;
  name: string;
  covers: Covers;
  /** Books missing from an otherwise covered testament. */
  without?: string[];
  /** Shown above the text where verse or psalm numbers don't line up. */
  numbering?: true;
  /** Absent for public-domain texts. */
  credit?: { holder: string; license: keyof typeof LICENSES; source: string };
};

const ebible = (id: string) => `https://ebible.org/Scriptures/details.php?id=${id}`;

/** Texts we may publish. The files live in data/bible/<id>. */
export const TRANSLATIONS: Translation[] = [
  { id: "kjv", short: "KJV", name: "King James Version", covers: "all" },
  { id: "bsb", short: "BSB", name: "Berean Standard Bible", covers: "all" },
  { id: "web", short: "WEB", name: "World English Bible", covers: "all" },
  { id: "asv", short: "ASV", name: "American Standard Version", covers: "all" },
  {
    id: "lsv", short: "LSV", name: "Literal Standard Version", covers: "all",
    credit: { holder: "© 2020 Covenant Press", license: "CC BY-SA 4.0", source: ebible("englsv") },
  },
  { id: "ylt", short: "YLT", name: "Young's Literal Translation", covers: "all" },
  { id: "asvbt", short: "ASVBT", name: "American Standard Version, Byzantine Text", covers: "all" },
  { id: "bbe", short: "BBE", name: "Bible in Basic English", covers: "all" },
  { id: "bre", short: "Brenton", name: "Brenton Septuagint", covers: "ot", without: ["Esth", "Dan"], numbering: true },
  { id: "dby", short: "Darby", name: "Darby Translation", covers: "all" },
  { id: "dra", short: "DRA", name: "Douay-Rheims 1899", covers: "all", numbering: true },
  {
    id: "f35", short: "F35", name: "Family 35 New Testament", covers: "nt",
    credit: { holder: "© 2016 Wilbur N. Pickering", license: "CC BY-SA 4.0", source: ebible("engf35") },
  },
  {
    id: "fbv", short: "FBV", name: "Free Bible Version", covers: "all",
    credit: { holder: "© 2018 Jonathan Gallagher", license: "CC BY-SA 4.0", source: ebible("engfbv") },
  },
  { id: "gnv", short: "GNV", name: "Geneva Bible 1599", covers: "all" },
  { id: "jps", short: "JPS", name: "JPS Tanakh 1917", covers: "ot" },
  { id: "cpb", short: "KJVCP", name: "KJV Cambridge Paragraph Bible", covers: "all" },
  { id: "lee", short: "Leeser", name: "Leeser Tanakh", covers: "ot" },
  { id: "msb", short: "MSB", name: "Majority Standard Bible", covers: "all" },
  {
    id: "noy", short: "Noyes", name: "Noyes Bible", covers: "all",
    without: "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth".split(" "),
  },
  {
    id: "ojb", short: "OJB", name: "Orthodox Jewish Bible", covers: "all", numbering: true,
    credit: { holder: "© Artists for Israel International", license: "CC BY 4.0", source: ebible("engojb") },
  },
  { id: "rv", short: "RV", name: "Revised Version", covers: "all" },
  {
    id: "tcent", short: "TCENT", name: "Text-Critical English New Testament", covers: "nt",
    credit: { holder: "© 2022 Robert Adam Boyd", license: "CC BY 4.0", source: ebible("engtcent") },
  },
  { id: "tnt", short: "Tyndale", name: "Tyndale New Testament", covers: "nt" },
  {
    id: "ulb", short: "ULB", name: "Unlocked Literal Bible", covers: "all",
    credit: { holder: "© 2017 Door43 World Missions Community", license: "CC BY-SA 4.0", source: ebible("engULB") },
  },
  { id: "wbs", short: "Webster", name: "Webster Bible", covers: "all" },
  { id: "webbe", short: "WEBBE", name: "World English Bible, British Edition", covers: "all" },
  { id: "wmb", short: "WMB", name: "World Messianic Bible", covers: "all" },
];

export const licenseUrl = (license: keyof typeof LICENSES) => LICENSES[license];

const byId = new Map(TRANSLATIONS.map((t) => [t.id, t]));
export const getTranslation = (id: string | undefined) => (id ? byId.get(id) : undefined);

const covers = (c: Covers, book: Book) => c === "all" || (c === "nt") === book.newTestament;
export const hasBook = (t: Translation, book: Book) => covers(t.covers, book) && !t.without?.includes(book.id);

/** Remembers the reader's choice. Set in the browser, read on the server. */
export const TRANSLATION_COOKIE = "bible_translation";
/** "hidden" when the reader has turned cross-references off. */
export const REFERENCES_COOKIE = "bible_references";

/** Copyrighted versions, opened on Bible Gateway. The code is theirs. */
const GATEWAY: [code: string, name: string, covers?: Covers][] = [
  ["NIV", "New International Version"],
  ["ESV", "English Standard Version"],
  ["NASB", "New American Standard Bible"],
  ["NLT", "New Living Translation"],
  ["NKJV", "New King James Version"],
  ["CSB", "Christian Standard Bible"],
  ["KJ21", "21st Century King James Version"],
  ["AMP", "Amplified Bible"],
  ["AMPC", "Amplified Bible, Classic Edition"],
  ["BRG", "BRG Bible"],
  ["CSBA", "Christian Standard Bible Anglicised"],
  ["CEB", "Common English Bible"],
  ["CJB", "Complete Jewish Bible"],
  ["CEV", "Contemporary English Version"],
  ["DLNT", "Disciples' Literal New Testament", "nt"],
  ["EASY", "EasyEnglish Bible"],
  ["ERV", "Easy-to-Read Version"],
  ["ESVUK", "English Standard Version Anglicised"],
  ["EHV", "Evangelical Heritage Version"],
  ["EXB", "Expanded Bible"],
  ["GW", "GOD'S WORD Translation"],
  ["GNT", "Good News Translation"],
  ["HCSB", "Holman Christian Standard Bible"],
  ["ICB", "International Children's Bible"],
  ["ISV", "International Standard Version"],
  ["PHILLIPS", "J.B. Phillips New Testament", "nt"],
  ["JUB", "Jubilee Bible 2000"],
  ["LSB", "Legacy Standard Bible"],
  ["LEB", "Lexham English Bible"],
  ["TLB", "Living Bible"],
  ["MSG", "The Message"],
  ["MEV", "Modern English Version"],
  ["MOUNCE", "Mounce Reverse Interlinear New Testament", "nt"],
  ["NOG", "Names of God Bible"],
  ["NABRE", "New American Bible (Revised Edition)"],
  ["NASB1995", "New American Standard Bible 1995"],
  ["NCB", "New Catholic Bible"],
  ["NCV", "New Century Version"],
  ["NET", "New English Translation"],
  ["NIRV", "New International Reader's Version"],
  ["NIVUK", "New International Version UK"],
  ["NLV", "New Life Version"],
  ["NMB", "New Matthew Bible", "nt"],
  ["NRSVUE", "New Revised Standard Version Updated Edition"],
  ["NRSVA", "New Revised Standard Version, Anglicised"],
  ["NRSVACE", "New Revised Standard Version, Anglicised Catholic Edition"],
  ["NRSVCE", "New Revised Standard Version Catholic Edition"],
  ["NTFE", "New Testament for Everyone", "nt"],
  ["RGT", "Revised Geneva Translation"],
  ["RSV", "Revised Standard Version"],
  ["RSVCE", "Revised Standard Version Catholic Edition"],
  ["TLV", "Tree of Life Version"],
  ["VOICE", "The Voice"],
  ["WE", "Worldwide English New Testament", "nt"],
  ["WYC", "Wycliffe Bible"],
];

export const gatewayLinks = (book: Book, chapter: number) =>
  GATEWAY.filter(([, , c = "all"]) => covers(c, book)).map(([code, name]) => ({
    code,
    name,
    href: `https://www.biblegateway.com/passage/?search=${encodeURIComponent(`${book.name} ${chapter}`)}&version=${code}`,
  }));
