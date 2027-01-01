import type { Warning } from './types';
import { urgentFirst, warningText } from './wording';

const FINE: Warning = { student_id: 'yusuf', last_sabaq: '2026-12-29', no_sabaq: null, unheard: [], fails: [] };

test.each<[Partial<Warning>, string]>([
  [{ no_sabaq: 8 }, 'No new sabaq for 8 school days'],
  [{ no_sabaq: 7, last_sabaq: null }, 'No sabaq yet for 7 school days'],
  [{ fails: ['sabaq_para'] }, 'Three Fails in a row in sabaq para'],
  [{ fails: ['sabaq', 'dhor'] }, 'Three Fails in a row in sabaq and dhor'],
  [{ unheard: [5] }, 'Juz 5 not heard for more than 21 school days'],
  [{ unheard: [2, 5, 30] }, 'Juz 2, 5 and 30 not heard for more than 21 school days'],
  [{ unheard: [2, 5, 7, 30] }, 'Juz 2, 5, 7 and 30 not heard for more than 21 school days'], // never "and 1 more"
  [{ unheard: [1, 2, 3, 4, 5] }, 'Juz 1, 2, 3 and 2 more not heard for more than 21 school days'],
  [
    { no_sabaq: 9, unheard: [1], fails: ['dhor'] },
    'No new sabaq for 9 school days. Three Fails in a row in dhor. Juz 1 not heard for more than 21 school days',
  ],
])('%j reads "%s"', (changes, text) => {
  expect(warningText({ ...FINE, ...changes })).toBe(text);
});

test('whoever has stopped or is stuck comes first, and the names stay in order', () => {
  const made = (student_id: string, changes: Partial<Warning>) => ({ ...FINE, student_id, ...changes });
  const all = [made('aisha', { unheard: [1] }), made('bilal', { fails: ['dhor'] }), made('hafsa', { unheard: [2] }), made('musa', { no_sabaq: 7, unheard: [3] })];
  expect(urgentFirst(all).map(({ student_id }) => student_id)).toEqual(['bilal', 'musa', 'aisha', 'hafsa']);
});
