import { bookDays, weekTotal } from './book';
import type { StaffLesson, StaffWeek } from './types';

const MONDAY = '2026-12-28';
const SCHOOL_DAYS = [1, 2, 3, 4, 6];
const lesson = (id: string, day: string, more: Partial<StaffLesson>): StaffLesson => ({
  id, day, kind: 'sabaq', slot: 1, start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76, lines: 7,
  result: 'good', note: null, teacher: 'Ustadh Kareem', mistakes: null, ...more,
});
const WEEK: StaffWeek = {
  lessons: [
    lesson('dhor', '2026-12-28', { kind: 'dhor', juz: 2, quarters: [1, 2], lines: null, mistakes: 0 }),
    lesson('sabaq', '2026-12-28', { mistakes: 1, note: 'Fluent.' }),
    lesson('fail', '2026-12-29', { result: 'fail', lines: 9, note: 'Again.', teacher: null }),
  ],
  attendance: [{ day: '2026-12-28', status: 'late', arrived_at: null }, { day: '2026-12-30', status: 'absent', arrived_at: null }],
};

test('a row for each school day up to today, with the parts in the order of a lesson', () => {
  const days = bookDays(MONDAY, SCHOOL_DAYS, WEEK, '2026-12-30');
  expect(days.map(({ day, mark, lines }) => [day, mark?.status ?? null, lines.map(({ id }) => id)])).toEqual([
    ['2026-12-28', 'late', ['sabaq', 'dhor']],
    ['2026-12-29', null, ['fail']],
    ['2026-12-30', 'absent', []],
  ]);
});

test('teachers see lines, counted mistakes and their own words for results', () => {
  const [{ lines }, { lines: failed }] = bookDays(MONDAY, SCHOOL_DAYS, WEEK, '2026-12-30');
  expect(lines[0]).toMatchObject({ portion: 'An-Nisa 75 to 76', counts: '7 lines, 1 mistake', word: 'Good', note: 'Ustadh Kareem: Fluent.' });
  expect(lines[1]).toMatchObject({ name: 'Dhor', portion: 'First half of Juz 2', counts: '0 mistakes', note: null }); // counted, and none
  expect(failed[0]).toMatchObject({ counts: '9 lines', word: 'Fail', note: 'Teacher: Again.' }); // not counted
});

test('the total leaves out sabaqs marked Fail, and says so', () => {
  expect(weekTotal(WEEK)).toEqual({ text: '7 lines', leftOut: true });
  const good = WEEK.lessons.filter(({ result }) => result !== 'fail');
  expect(weekTotal({ ...WEEK, lessons: good })).toEqual({ text: '7 lines', leftOut: false });
  expect(weekTotal({ lessons: [], attendance: [] })).toEqual({ text: 'None', leftOut: false });
});
