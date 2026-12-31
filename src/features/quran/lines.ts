import surahs from './surahs.json'; // made by scripts/build-quran-index.mjs (Appendix B)

export type Ayah = { surah: number; ayah: number };

/** Typical page count of a print, by its lines per page. Publishers differ by a page or two. */
export const PAGES: Record<number, number> = { 9: 1890, 13: 848, 14: 731, 15: 606, 16: 548, 17: 487 };
const HEADING_LINES = 230; // surah titles and basmalas, which nobody counts as sabaq
const ALL_LETTERS = surahs.reduce((sum, s) => sum + s.letters.reduce((a, b) => a + b, 0), 0);

export const ayahCount = (surah: number) => surahs[surah - 1].letters.length;

/** Every ayah from start to end. An end in an earlier surah means the student works backwards. */
export function passage(start: Ayah, end: Ayah): Ayah[] {
  const step = end.surah < start.surah ? -1 : 1;
  const out: Ayah[] = [];
  for (let s = start.surah; ; s += step) {
    const first = s === start.surah ? start.ayah : 1;
    const last = s === end.surah ? end.ayah : ayahCount(s);
    for (let ayah = first; ayah <= last; ayah++) out.push({ surah: s, ayah });
    if (s === end.surah) return out;
  }
}

/** Lines the passage takes up in the student's print, or null if we do not know the print. */
export function estimateLines(start: Ayah, end: Ayah, linesPerPage: number | null): number | null {
  if (linesPerPage === null || !(linesPerPage in PAGES)) return null;
  const letters = passage(start, end).reduce((sum, a) => sum + surahs[a.surah - 1].letters[a.ayah - 1], 0);
  const textLines = PAGES[linesPerPage] * linesPerPage - HEADING_LINES;
  return Math.max(1, Math.round((letters / ALL_LETTERS) * textLines));
}
