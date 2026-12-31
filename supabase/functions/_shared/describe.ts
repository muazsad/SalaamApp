// The wording of portions and results, from section 3 of docs/SPEC.md. The app and the Edge
// Functions both load this file, so it imports nothing. Whoever calls it hands in the surah names.

export type Kind = 'sabaq' | 'sabaq_para' | 'dhor' | 'juz_test';
export type Result = 'good' | 'mistakes' | 'fail';

/** What was recited. The names are the columns of `recitations`, so a row can be passed as it is. */
export type Portion = {
  kind: Kind;
  juz?: number | null;
  start_surah?: number | null;
  start_ayah?: number | null;
  end_surah?: number | null;
  end_ayah?: number | null;
  ends_partway?: boolean;
  page_from?: number | null;
  page_to?: number | null;
  quarters?: number[] | null;
};

/** What is set as next. The names are the columns of `next_portions`. */
export type NextPortion = Omit<Portion, 'ends_partway'> & {
  is_repeat?: boolean;
  due_on?: string | null;
};

/** What each result is called. Parents get gentler words than teachers. */
export const RESULT_WORDS: Record<Result, { teachers: string; parents: string }> = {
  good: { teachers: 'Good', parents: 'Good' },
  mistakes: { teachers: 'Mistakes', parents: 'Passed with mistakes' },
  fail: { teachers: 'Fail', parents: 'To repeat' },
};

const ORDINALS = ['1st', '2nd', '3rd', '4th'];

export function describePortion(portion: Portion, surahNames: readonly string[]): string {
  switch (portion.kind) {
    case 'sabaq':
      return describeAyahs(portion, surahNames) + (portion.ends_partway ? ' (in part)' : '');
    case 'sabaq_para': {
      const from = known(portion.page_from);
      const to = known(portion.page_to);
      return `Juz ${known(portion.juz)}, ${from === to ? `page ${from}` : `pages ${from} to ${to}`}`;
    }
    case 'dhor':
    case 'juz_test':
      return describeQuarters(known(portion.juz), known(portion.quarters));
  }
}

/** The same wording for what is next, where the end of a portion may still be open. */
export function describeNext(next: NextPortion, surahNames: readonly string[]): string {
  if (next.kind === 'sabaq') {
    const start = `${surahName(next.start_surah, surahNames)} ${known(next.start_ayah)}`;
    if (next.end_ayah == null) return `From ${start}`;
    if (isRestOfAyah(next)) return `The rest of ${start}`;
  }
  if (next.kind === 'sabaq_para' && next.page_to == null) {
    return `Juz ${known(next.juz)}, page ${known(next.page_from)} to the latest sabaq`;
  }
  return describePortion(next, surahNames) + (next.is_repeat ? ' again' : '');
}

/**
 * Whether this next sabaq is the rest of an ayah the student stopped inside. `next_portions` has no
 * column for that, so it is saved as one ayah with its end filled in that is not a repeat. Every
 * other next sabaq of a single ayah has an open end or is a repeat.
 */
export function isRestOfAyah(next: NextPortion): boolean {
  return (
    next.kind === 'sabaq' &&
    !next.is_repeat &&
    next.end_ayah != null &&
    next.start_surah === next.end_surah &&
    next.start_ayah === next.end_ayah
  );
}

function describeAyahs(portion: Portion, surahNames: readonly string[]): string {
  const start = `${surahName(portion.start_surah, surahNames)} ${known(portion.start_ayah)}`;
  const endAyah = known(portion.end_ayah);
  if (portion.start_surah !== portion.end_surah) {
    return `${start} to ${surahName(portion.end_surah, surahNames)} ${endAyah}`;
  }
  return portion.start_ayah === endAyah ? start : `${start} to ${endAyah}`;
}

function describeQuarters(juz: number, quarters: number[]): string {
  const sorted = [1, 2, 3, 4].filter((quarter) => quarters.includes(quarter));
  switch (sorted.join()) {
    case '':
      throw new Error('This portion is incomplete.');
    case '1,2,3,4':
      return `Juz ${juz}`;
    case '1,2':
      return `First half of Juz ${juz}`;
    case '3,4':
      return `Second half of Juz ${juz}`;
    case '1,2,3':
      return `First three quarters of Juz ${juz}`;
  }
  const words = sorted.map((quarter) => ORDINALS[quarter - 1]);
  const last = words.pop();
  return words.length === 0
    ? `${last} quarter of Juz ${juz}`
    : `${words.join(', ')} and ${last} quarters of Juz ${juz}`;
}

function surahName(surah: number | null | undefined, surahNames: readonly string[]): string {
  return known(surahNames[known(surah) - 1]);
}

/** The database only accepts complete recitations, so a gap here is a bug, not something to word. */
function known<T>(value: T | null | undefined): T {
  if (value == null) throw new Error('This portion is incomplete.');
  return value;
}

// A whole day ------------------------------------------------------------------

type Part = { kind: Kind; slot: number };

const NAMES: Record<Kind, string> = { sabaq: 'Sabaq', sabaq_para: 'Sabaq para', dhor: 'Dhor', juz_test: 'Juz test' };
const ORDER: Kind[] = ['sabaq', 'sabaq_para', 'dhor', 'juz_test'];

/** For sorting the parts of a day in the order of a lesson. */
export const inOrder = (a: Part, b: Part): number => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.slot - b.slot;

/** "Dhor", or "Dhor 1" and "Dhor 2" when there are two. */
export const nameOf = ({ kind, slot }: Part, all: readonly Part[]): string =>
  NAMES[kind] + (kind === 'dhor' && all.some((other) => other.slot > 1) ? ` ${slot}` : '');

/** Whose name stands with a note when the teacher's login has been deleted. */
export const NO_NAME = 'Teacher';

/** There is no field for mistakes here, and there must never be one: this is what parents are sent. */
export type LessonOfDay = Portion & {
  slot: number;
  result: Result;
  note: string | null;
  /** The display name of whoever recorded it. Null when that login no longer exists. */
  teacher: string | null;
};

/** The daily message to parents: a line for each part, then a line for each note. */
export function describeDay(lessons: readonly LessonOfDay[], surahNames: readonly string[]): string {
  const sorted = [...lessons].sort(inOrder);
  return [
    ...sorted.map((lesson) => `${nameOf(lesson, lessons)}: ${describePortion(lesson, surahNames)}. ${RESULT_WORDS[lesson.result].parents}`),
    ...sorted.flatMap(({ note, teacher }) => (note === null ? [] : [`${teacher ?? NO_NAME}: ${note.trim().replace(/\s+/g, ' ')}`])),
  ].join('\n');
}
