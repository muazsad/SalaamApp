// What comes next, from section 3 of docs/SPEC.md. Everything here is a suggestion the teacher can
// change. The objects use the column names of `next_portions`, so they can be sent as `p_next`.

import { ayahCount, type Ayah } from '@/features/quran/lines';
import type { Day } from '@/lib/dates';

import type { NextPortion, Portion, Result } from './wording';

export type SurahOrder = 'forward' | 'backward';

/** A juz the student has finished. Null means it has never been heard since. */
export type FinishedJuz = { juz: number; daysSinceHeard: number | null };

type Recited<K extends Portion['kind'], Columns extends keyof Portion> = { kind: K } & {
  [Column in Columns]: NonNullable<Portion[Column]>;
};
export type Sabaq = Recited<'sabaq', 'start_surah' | 'start_ayah' | 'end_surah' | 'end_ayah' | 'ends_partway'>;
export type SabaqPara = Recited<'sabaq_para', 'juz' | 'page_from' | 'page_to'>;
export type Dhor = Recited<'dhor', 'juz' | 'quarters'>;
export type JuzTest = Recited<'juz_test', 'juz' | 'quarters'>;

const ALL_QUARTERS = [1, 2, 3, 4];

/** The ayah after this one, in the student's order of surahs. Null at the end of the last surah. */
export function ayahAfter({ surah, ayah }: Ayah, order: SurahOrder): Ayah | null {
  if (ayah < ayahCount(surah)) return { surah, ayah: ayah + 1 };
  const nextSurah = order === 'backward' ? surah - 1 : surah + 1;
  return nextSurah < 1 || nextSurah > 114 ? null : { surah: nextSurah, ayah: 1 };
}

/**
 * Null means there is nothing left, so ask the teacher. Do not send that null as `p_next`: it would
 * leave the old portion set as next.
 */
export function nextSabaq(recited: Sabaq, result: Result, order: SurahOrder): NextPortion | null {
  const { start_surah, start_ayah, end_surah, end_ayah } = recited;
  if (result === 'fail') {
    return { kind: 'sabaq', start_surah, start_ayah, end_surah, end_ayah, is_repeat: true };
  }
  if (recited.ends_partway) {
    // One ayah with its end filled in, and not a repeat: see isRestOfAyah in describe.ts.
    return { kind: 'sabaq', start_surah: end_surah, start_ayah: end_ayah, end_surah, end_ayah, is_repeat: false };
  }
  const after = ayahAfter({ surah: end_surah, ayah: end_ayah }, order);
  return after && { kind: 'sabaq', start_surah: after.surah, start_ayah: after.ayah, end_surah: null, end_ayah: null, is_repeat: false };
}

/** After Good or Mistakes the last page is left empty, which means up to the latest sabaq. */
export function nextSabaqPara({ juz, page_from, page_to }: SabaqPara, result: Result): NextPortion {
  const failed = result === 'fail';
  return { kind: 'sabaq_para', juz, page_from, page_to: failed ? page_to : null, is_repeat: failed };
}

/**
 * The last page to fill in on the form when next leaves it empty: the one from last time, so that a
 * lesson with nothing to change takes two taps. Null when last time does not fit, so ask.
 */
export function lastPageToFill(next: NextPortion, lastTime: SabaqPara | null): number | null {
  if (next.page_to != null) return next.page_to;
  const fits = lastTime !== null && lastTime.juz === next.juz && lastTime.page_to >= (next.page_from ?? 1);
  return fits ? lastTime.page_to : null;
}

/**
 * `finished` is every finished juz. When a record is being corrected, leave that record out of its
 * days since last heard, or the juz first saved by mistake counts as heard today.
 * `otherDhorJuz` is the juz set as next for the student's other dhor, if there is one.
 */
export function nextDhor(
  recited: Dhor,
  result: Result,
  finished: readonly FinishedJuz[],
  otherDhorJuz: number | null,
): NextPortion {
  const heard = ALL_QUARTERS.filter((quarter) => recited.quarters.includes(quarter));
  if (result === 'fail') return { kind: 'dhor', juz: recited.juz, quarters: heard, is_repeat: true };

  const left = ALL_QUARTERS.filter((quarter) => quarter > Math.max(...heard));
  if (left.length > 0) {
    return { kind: 'dhor', juz: recited.juz, quarters: left.slice(0, heard.length), is_repeat: false };
  }

  const waiting = finished
    .filter(({ juz }) => juz !== recited.juz && juz !== otherDhorJuz)
    .sort((a, b) => daysWaited(b) - daysWaited(a) || a.juz - b.juz);
  return {
    kind: 'dhor',
    juz: waiting.length > 0 ? waiting[0].juz : recited.juz,
    quarters: ALL_QUARTERS.slice(0, heard.length),
    is_repeat: false,
  };
}

/** A juz never heard has waited longest. A large number, because Infinity - Infinity is not 0. */
const daysWaited = ({ daysSinceHeard }: FinishedJuz) => daysSinceHeard ?? Number.MAX_SAFE_INTEGER;

/**
 * After a Fail, the same juz again, for the teacher to give a date. Otherwise null: nothing is next
 * until a test is booked, and the database clears the booking of the test just taken.
 */
export function nextJuzTest({ juz }: JuzTest, result: Result): NextPortion | null {
  if (result !== 'fail') return null;
  return { kind: 'juz_test', juz, quarters: [...ALL_QUARTERS], is_repeat: true, due_on: null };
}

/**
 * Only today's record moves what is next. When a past day is filled in, corrected or deleted, leave
 * it alone and send `p_next` as null.
 */
export const changesNext = (day: Day, today: Day) => day === today;

/**
 * What to set as next after deleting today's record: the deleted portion, so that the student does
 * not skip a lesson nobody heard. A single ayah gets an open end, because one with its end filled
 * in means the rest of that ayah.
 */
export function nextAfterDelete(deleted: Sabaq | SabaqPara | Dhor | JuzTest): NextPortion {
  switch (deleted.kind) {
    case 'sabaq': {
      const { kind, start_surah, start_ayah, end_surah, end_ayah } = deleted;
      const oneAyah = start_surah === end_surah && start_ayah === end_ayah;
      return {
        kind,
        start_surah,
        start_ayah,
        end_surah: oneAyah ? null : end_surah,
        end_ayah: oneAyah ? null : end_ayah,
        is_repeat: false,
      };
    }
    case 'sabaq_para':
      return { kind: deleted.kind, juz: deleted.juz, page_from: deleted.page_from, page_to: deleted.page_to, is_repeat: false };
    case 'dhor':
    case 'juz_test':
      return { kind: deleted.kind, juz: deleted.juz, quarters: deleted.quarters, is_repeat: false };
  }
}

/** Dhor 2 is asked for only when one is set as next. Otherwise offer "Add a second dhor". */
export const hasSecondDhor = (next: readonly { kind: string; slot: number }[]) =>
  next.some(({ kind, slot }) => kind === 'dhor' && slot === 2);
