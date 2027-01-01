import type { ClassProgress } from './types';
import { isDone, noSchoolText, progressText } from './wording';

const DONE: ClassProgress = { class_id: 'a', class: 'Class 1', teachers: ['Ustadh Kareem'], no_attendance: 0, no_lesson: [] };

test('a class is done when it has its attendance, and nobody is without a lesson', () => {
  expect(isDone(DONE)).toBe(true);
  expect(isDone({ ...DONE, no_attendance: 1 })).toBe(false);
  expect(isDone({ ...DONE, no_lesson: ['Yusuf'] })).toBe(false);
});

test.each<[Partial<ClassProgress>, string]>([
  [{ no_attendance: 1 }, 'Ustadh Kareem. Attendance missing for 1 student'],
  [{ teachers: ['Ustadh Kareem', 'Ustadha Maryam'], no_lesson: ['Musa', 'Yusuf'] }, 'Ustadh Kareem and Ustadha Maryam. No lesson yet: Musa and Yusuf'],
  [{ teachers: [], no_attendance: 9, no_lesson: ['Yusuf'] }, 'No teacher. Attendance missing for 9 students. No lesson yet: Yusuf'],
  [{ no_lesson: ['A', 'B', 'C', 'D'] }, 'Ustadh Kareem. No lesson yet: A, B, C and D'], // never "and 1 more"
  [{ no_lesson: ['A', 'B', 'C', 'D', 'E'] }, 'Ustadh Kareem. No lesson yet: A, B, C and 2 more'],
])('%j reads "%s"', (changes, text) => {
  expect(progressText({ ...DONE, ...changes })).toBe(text);
});

test('a day without school says why', () => {
  const days = [1, 2, 3, 4, 6]; // 1 January 2027 is a Friday
  expect(noSchoolText({ classes: [], school_break: null }, days, '2026-12-31')).toBeNull();
  expect(noSchoolText({ classes: [], school_break: null }, days, '2027-01-01')).toBe('No school today.');
  expect(noSchoolText({ classes: [], school_break: 'Winter break' }, days, '2026-12-31')).toBe('No school today: Winter break.');
});
