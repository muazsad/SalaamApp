import type { Course } from './types';
import { beforeLast, gradeDay, numbersNow, progressText } from './wording';

const TODAY = '2026-12-30';
const course: Course = {
  id: 'math',
  name: 'Math',
  grades: [],
  known: { grade: [{ day: '2026-12-22', value: 78 }], percent_complete: [{ day: TODAY, value: 40 }, { day: '2026-12-22', value: 36 }], missing_work: [] },
};

test('what is known now can be from different days', () => {
  expect(numbersNow(course)).toEqual({ grade: 78, percent_complete: 40, missing_work: null });
  expect(gradeDay(course, TODAY)).toBe('Tuesday 22 December');
  expect(gradeDay({ ...course, known: { ...course.known, grade: [{ day: TODAY, value: 80 }] } }, TODAY)).toBe('Today');
  expect(gradeDay({ ...course, known: { ...course.known, grade: [] } }, TODAY)).toBeNull();
});

test('how far a class is, in words', () => {
  expect(progressText({ percent_complete: 40, missing_work: 2 })).toBe('40% complete, 2 missing');
  expect(progressText({ percent_complete: 40, missing_work: 0 })).toBe('40% complete, nothing missing');
  expect(progressText({ percent_complete: null, missing_work: 0 })).toBe('Nothing missing');
  expect(progressText({ percent_complete: null, missing_work: null })).toBeNull();
});

test('under the last grade stand the ones before it, and nothing twice', () => {
  const row = (day: string, grade: number | null) => ({ id: day, day, grade, percent_complete: 40, missing_work: null });
  const days = (grades: Course['grades'], known: Course['known']['grade']) => beforeLast({ ...course, grades, known: { ...course.known, grade: known } }).map(({ day }) => day);
  // Today only how far the class is was entered, which is already in the last numbers.
  expect(days([row(TODAY, null), row('2026-12-22', 78), row('2026-12-15', 70)], [{ day: '2026-12-22', value: 78 }])).toEqual(['2026-12-15']);
  expect(days([row(TODAY, null), row('2026-12-22', null)], [])).toEqual(['2026-12-22']);
  expect(days([], [])).toEqual([]);
});
