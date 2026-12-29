import {
  type BuiltPlan,
  type PlanConfig,
  type PlanDay,
  WEEKDAYS,
  WORDS_PER_MINUTE,
  MONTHS,
  dateOf,
  dayText,
  isDayRead,
  planTitle,
  chapterPath,
  shortDate,
  toIso,
} from "./plan";

export function download(name: string, type: string, body: BlobPart) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** iCalendar lines may be at most 75 bytes; longer ones are folded. */
function fold(s: string): string {
  const enc = new TextEncoder();
  let out = "";
  let n = 0;
  for (const c of s) {
    const l = enc.encode(c).length;
    if (n + l > 73) {
      out += "\r\n ";
      n = 1;
    }
    out += c;
    n += l;
  }
  return out;
}

const esc = (s: string) => s.replace(/[\\;,]/g, "\\$&");
const icsDate = (n: number) => toIso(n).replace(/-/g, "");

/** `key` tells one plan's days from another's. `live` is for an address calendar
 *  apps keep reading, so a day keeps its id whatever plan it belongs to. */
export function toIcs(key: string, plan: BuiltPlan, live = false): string {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//bible.mncoleman.com//Bible Tracker//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Bible reading",
    ...(live ? ["REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H"] : []),
  ];
  for (const d of plan.days) {
    const first = [...d.ch, ...d.extra][0];
    if (first === undefined) continue;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${live ? "reading" : key}-${toIso(d.d)}@bible.mncoleman.com`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(d.d)}`,
      `DTEND;VALUE=DATE:${icsDate(d.d + 1)}`,
      `SUMMARY:${esc(dayText(d))}`,
      `DESCRIPTION:${esc(`https://bible.mncoleman.com${chapterPath(first)}`)}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT"
    );
  }
  return [...lines, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}

export function toCsv(plan: BuiltPlan, read: ReadonlySet<number>): string {
  const rows = plan.days.map((d) =>
    [
      toIso(d.d),
      WEEKDAYS[dateOf(d.d).w],
      `"${dayText(d)}"`,
      Math.round(d.words / WORDS_PER_MINUTE),
      isDayRead(d, read) ? "Yes" : "",
    ].join(",")
  );
  return "\ufeffDate,Day,Reading,Minutes,Done\r\n" + rows.join("\r\n") + "\r\n";
}

/** A printable checklist on US Letter. A 60 day plan fits one page. */
export async function toPdf(
  c: PlanConfig,
  plan: BuiltPlan,
  read: ReadonlySet<number>
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.setTitle(`Bible Tracker: ${planTitle(c)}`);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const W = 612, H = 792, M = 40, GAP = 18;
  const cols = 3;
  const colW = (W - 2 * M - GAP * (cols - 1)) / cols;
  const size = 8.5, lead = 11, dateW = 48, bottom = M + 14;
  const ink = rgb(0.1, 0.1, 0.1), grey = rgb(0.45, 0.45, 0.45);

  const wrap = (text: string, max: number) => {
    const lines: string[] = [];
    let line = "";
    // Break between readings, never inside one ("1 Corinthians 1–16").
    for (const word of text.split(/(?<=,) /)) {
      const next = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(next, size) > max) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    return [...lines, line];
  };

  let page = doc.addPage([W, H]);
  page.drawText("Bible Tracker", { x: M, y: H - M - 8, size: 10, font, color: grey });
  page.drawText(planTitle(c), { x: M, y: H - M - 28, size: 18, font: bold, color: ink });
  page.drawText(`${shortDate(c.start, true)} to ${shortDate(c.end, true)}`, {
    x: M, y: H - M - 43, size: 10, font, color: grey,
  });
  let top = H - M - 66;
  let col = 0;
  let y = top;
  let month = -1;

  const room = (h: number) => {
    if (y - h >= bottom) return;
    col++;
    if (col === cols) {
      page = doc.addPage([W, H]);
      col = 0;
      top = H - M - 8;
    }
    y = top;
  };

  const drawDay = (d: PlanDay) => {
    const at = dateOf(d.d);
    const lines = wrap(dayText(d) || "Catch-up day", colW - dateW);
    const h = lines.length * lead + 3;
    const key = at.y * 12 + at.m;
    if (key !== month) {
      room(h + 24);
      if (y !== top) y -= 7;
      page.drawText(`${MONTHS[at.m]} ${at.y}`, {
        x: M + col * (colW + GAP), y, size: 9.5, font: bold, color: ink,
      });
      y -= 15;
      month = key;
    } else room(h);
    const x = M + col * (colW + GAP);
    page.drawRectangle({
      x, y: y - 1, width: 7.5, height: 7.5, borderWidth: 0.7, borderColor: grey,
      color: isDayRead(d, read) ? grey : undefined,
    });
    page.drawText(`${WEEKDAYS[at.w].slice(0, 3)} ${shortDate(d.d).split(" ")[1]}`, {
      x: x + 14, y, size, font, color: grey,
    });
    lines.forEach((l, i) =>
      page.drawText(l, { x: x + dateW, y: y - i * lead, size, font, color: ink })
    );
    y -= h;
  };
  plan.days.forEach(drawDay);

  const pages = doc.getPages();
  pages.forEach((p, i) =>
    p.drawText(`bible.mncoleman.com${pages.length > 1 ? `   ${i + 1} of ${pages.length}` : ""}`, {
      x: M, y: M - 12, size: 7.5, font, color: grey,
    })
  );
  return doc.save();
}
