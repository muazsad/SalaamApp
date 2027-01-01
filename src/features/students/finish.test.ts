import { addDays } from '@/lib/dates';

import { paceAndFinish } from './finish';
import type { Setup, StudentDetails } from './types';

const today = '2026-12-31';
const setup: Setup = { lines_per_page: 13, print_name: null, current_juz: 1, surah_order: 'forward' };
const days = [0, 1, 2, 3].map((n) => addDays(today, -n));
const attendance: StudentDetails['attendance'] = days.map((day) => ({ day, status: 'present', arrived_at: null }));
const sabaqs = (lines: number): StudentDetails['sabaqs'] => days.map((day) => ({ day, lines, result: 'good' }));
const finished = (count: number) => Array.from({ length: count }, (_, n) => ({ juz: n + 1, finished_on: today }));
const of = (more: object) => paceAndFinish({ setup, finished: [], sabaqs: sabaqs(13), attendance, studyDaysPerYear: 200, today, ...more });

test('a row of the worked cases in the spec: 13 lines a day in a 13-line print', () => {
  expect(of({})).toEqual({ pace: '13 lines a day over the last four weeks', finish: 'In about 4 years 3 months' });
});

test('days away do not count against the pace, and lines marked Fail do not count for it', () => {
  const some = [...sabaqs(10).slice(0, 2), { day: days[2], lines: 10, result: 'fail' as const }];
  expect(of({ sabaqs: some, attendance: [...attendance.slice(0, 3), { day: days[3], status: 'excused', arrived_at: null }] }).pace).toBe('6.7 lines a day over the last four weeks');
});

test('says why there is no estimate', () => {
  expect(of({ setup: { ...setup, lines_per_page: null } }).finish).toBe('Not known for another print');
  expect(of({ sabaqs: [], attendance: [] })).toEqual({ pace: 'No sabaq lines in the last four weeks', finish: 'Not known without a pace' });
  expect(of({ sabaqs: [] }).finish).toBe('Not known without a pace'); // here, but no sabaq
});

test('the last stretch, and the end', () => {
  expect(of({ finished: finished(29), sabaqs: sabaqs(400) }).finish).toBe('In less than a month');
  expect(of({ finished: finished(30) }).finish).toBe('All 30 juz are finished');
  expect(of({ sabaqs: sabaqs(1) }).pace).toBe('1 line a day over the last four weeks');
});
