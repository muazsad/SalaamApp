// The rules of the set-up form: the student's print, the current juz and the finished ones.

import { PAGES } from '@/features/quran/lines';
import surahs from '@/features/quran/surahs.json';
import type { SurahOrder } from '@/features/recitations/next';
import { type ToSend } from '@/lib/useDraft';

import type { Setup } from './types';

/** The prints whose lines can be estimated, by their lines on a page. */
export const PRINTS = Object.keys(PAGES).map(Number);

const ALL_JUZ = Array.from({ length: 30 }, (_, n) => n + 1);

export type SetupDraft = {
  /** Lines on a page, or 'other' for another print. Null while nothing is chosen. */
  print: number | 'other' | null;
  publisher: string;
  order: SurahOrder;
  current: number | null;
  finished: readonly number[];
};

export type SetupToSave = {
  /** All of it, for a student who had none when the page was opened. */
  setup: Setup | null;
  /** Only what was changed, for a student who has one by now. */
  changes: Partial<Setup>;
  /** Juz to add to the finished ones, and juz to take away from them. */
  finished: number[];
  notFinished: number[];
};

export function startSetup(setup: Setup | null, finished: readonly number[]): SetupDraft {
  return {
    print: setup && (setup.lines_per_page ?? 'other'),
    publisher: setup?.print_name ?? '',
    order: setup?.surah_order ?? 'forward',
    current: setup?.current_juz ?? null,
    finished: inOrder(finished),
  };
}

const inOrder = (juz: readonly number[]) => ALL_JUZ.filter((one) => juz.includes(one));

/** The current juz is not finished yet, except for a student who has finished all the others. */
export const mayBeFinished = ({ current, finished }: SetupDraft, juz: number) =>
  juz !== current || finished.includes(juz) || finished.length === ALL_JUZ.length - 1;

export const withCurrent = (draft: SetupDraft, current: number): SetupDraft => ({
  ...draft,
  current,
  finished: draft.finished.length === ALL_JUZ.length ? draft.finished : draft.finished.filter((juz) => juz !== current),
});

export const withFinished = (draft: SetupDraft, juz: number): SetupDraft => ({
  ...draft,
  finished: draft.finished.includes(juz) ? draft.finished.filter((one) => one !== juz) : inOrder([...draft.finished, juz]),
});

/** The juz that a student in the current one has usually finished: all before it in their order. */
export function juzBefore({ current, order }: SetupDraft): number[] {
  if (current === null) return [];
  return ALL_JUZ.filter((juz) => (order === 'backward' ? juz > current : juz < current));
}

/** "Juz 1 to 4 are finished", for the button that fills them in at once. Null when that adds nothing. */
export function finishBeforeText(draft: SetupDraft): string | null {
  const before = juzBefore(draft);
  if (before.every((juz) => draft.finished.includes(juz))) return null;
  return before.length === 1 ? `Juz ${before[0]} is finished` : `Juz ${before[0]} to ${before.at(-1)} are finished`;
}

export const withAllBefore = (draft: SetupDraft): SetupDraft => ({
  ...draft,
  finished: inOrder([...draft.finished, ...juzBefore(draft)]),
});

/** What is still to choose, in the words of the Save button. Null when it can be saved. */
export function missingFromSetup({ print, current }: SetupDraft): string | null {
  if (print === null) return 'Choose the lines on a page';
  return current === null ? 'Choose the current juz' : null;
}

export const tidySetup = (draft: SetupDraft): SetupDraft => ({ ...draft, publisher: draft.publisher.trim() });

/** All or a part of the form, in the database's words. What is not chosen yet is not in it. */
const asSetup = ({ print, publisher, current, order }: Partial<SetupDraft>): Partial<Setup> => ({
  ...(print != null && { lines_per_page: print === 'other' ? null : print }),
  ...(publisher !== undefined && { print_name: publisher || null }),
  ...(current != null && { current_juz: current }),
  ...(order !== undefined && { surah_order: order }),
});

/** For a form on which nothing is missing. */
export function setupToSave(opened: SetupDraft, draft: SetupDraft, { changes, links }: ToSend<SetupDraft>): SetupToSave {
  const { add: finished, remove: notFinished } = links('finished');
  return {
    setup: missingFromSetup(opened) === null ? null : (asSetup(tidySetup(draft)) as Setup),
    changes: asSetup(changes),
    finished,
    notFinished,
  };
}

/** "15 lines a page, Taj Company" */
export const printText = ({ lines_per_page, print_name }: Setup) =>
  [lines_per_page === null ? 'Another print' : `${lines_per_page} lines a page`, print_name].filter(Boolean).join(', ');

/** "Forwards, from Al-Fatihah to An-Nas" */
export function orderText(order: SurahOrder): string {
  const first = surahs[0].name;
  const last = surahs[surahs.length - 1].name;
  return order === 'backward' ? `Backwards, from ${last} to ${first}` : `Forwards, from ${first} to ${last}`;
}
