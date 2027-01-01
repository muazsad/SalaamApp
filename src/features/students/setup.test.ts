import { toSend } from '@/lib/useDraft';

import {
  finishBeforeText,
  mayBeFinished,
  missingFromSetup,
  orderText,
  PRINTS,
  printText,
  type SetupDraft,
  setupToSave,
  startSetup,
  tidySetup,
  withAllBefore,
  withCurrent,
  withFinished,
} from './setup';
import type { Setup } from './types';

const SAVED: Setup = { lines_per_page: 15, print_name: 'Taj Company', current_juz: 5, surah_order: 'forward' };
const NEW = startSetup(null, []);
const send = (opened: SetupDraft, draft: SetupDraft, tried: Partial<SetupDraft>[] = []) => setupToSave(opened, draft, toSend(tidySetup(opened), tidySetup(draft), tried));
const from = (draft: SetupDraft, more: Partial<SetupDraft>): SetupDraft => ({ ...draft, ...more });

test('the prints are the ones the database takes', () => {
  expect(PRINTS).toEqual([9, 13, 14, 15, 16, 17]);
});

test('a new student needs a print and a current juz, and nothing else', () => {
  expect(missingFromSetup(NEW)).toBe('Choose the lines on a page');
  expect(missingFromSetup(from(NEW, { print: 'other' }))).toBe('Choose the current juz');
  expect(send(NEW, from(NEW, { print: 'other', current: 1 }))).toEqual({
    setup: { lines_per_page: null, print_name: null, current_juz: 1, surah_order: 'forward' },
    changes: { lines_per_page: null, current_juz: 1 }, // in case someone else has set the student up meanwhile
    finished: [],
    notFinished: [],
  });
});

test('the juz before the current one can be finished at once, in the order the student works', () => {
  const forward = from(NEW, { current: 5, finished: [2, 30] });
  expect(finishBeforeText(forward)).toBe('Juz 1 to 4 are finished');
  expect(withAllBefore(forward).finished).toEqual([1, 2, 3, 4, 30]);
  expect(finishBeforeText(withAllBefore(forward))).toBeNull();

  expect(finishBeforeText(from(forward, { order: 'backward', current: 28, finished: [] }))).toBe('Juz 29 to 30 are finished');
  expect(finishBeforeText(from(NEW, { current: 2 }))).toBe('Juz 1 is finished');
  expect(finishBeforeText(from(NEW, { current: 1 }))).toBeNull();
  expect(finishBeforeText(NEW)).toBeNull();
});

test('the current juz is not finished, unless all the others are', () => {
  const draft = from(NEW, { current: 5, finished: [4] });
  expect(mayBeFinished(draft, 5)).toBe(false);
  expect(mayBeFinished(draft, 6)).toBe(true);
  expect(withCurrent(draft, 4)).toMatchObject({ current: 4, finished: [] });

  const almost = from(draft, { finished: Array.from({ length: 30 }, (_, n) => n + 1).filter((juz) => juz !== 5) });
  expect(mayBeFinished(almost, 5)).toBe(true);
  const all = withFinished(almost, 5);
  expect(all.finished).toHaveLength(30);
  expect(withCurrent(all, 1).finished).toHaveLength(30);
});

test('a change sends only what changed', () => {
  const opened = startSetup(SAVED, [30, 1, 2]);
  expect(opened.finished).toEqual([1, 2, 30]);
  const draft = withFinished(withFinished(from(opened, { publisher: ' Qudratullah ' }), 30), 3);
  expect(send(opened, draft)).toEqual({ setup: null, changes: { print_name: 'Qudratullah' }, finished: [3], notFinished: [30] });
  expect(send(opened, from(opened, { print: 'other', order: 'backward' })).changes).toEqual({ lines_per_page: null, surah_order: 'backward' });
  expect(toSend(opened, withFinished(withFinished(opened, 3), 3)).changes).toEqual({});
});

test('what a lost answer may have saved is taken back', () => {
  const opened = startSetup(SAVED, [1, 2]);
  const tried = [{ print: 16, finished: [1, 3] }];
  expect(send(opened, opened, tried)).toEqual({ setup: null, changes: { lines_per_page: 15 }, finished: [2], notFinished: [3] });
  // Another admin may have chosen "backward" since. Nobody touched that here, so it is not sent.
  expect(send(NEW, from(NEW, { print: 15, current: 5 }), [{ print: 16, current: 5, publisher: 'Taj' }]).changes).toEqual({ lines_per_page: 15, print_name: null, current_juz: 5 });
});

test('the print in words', () => {
  expect(printText(SAVED)).toBe('15 lines a page, Taj Company');
  expect(printText({ ...SAVED, lines_per_page: null, print_name: null })).toBe('Another print');
});

test('the order in words', () => {
  expect(orderText('forward')).toBe('Forwards, from Al-Fatihah to An-Nas');
  expect(orderText('backward')).toBe('Backwards, from An-Nas to Al-Fatihah');
});
