// The words around a grade.

import { fullDate } from '@/features/children/days';
import type { Day } from '@/lib/dates';

import type { Box, Course, Grade, LowGrade, Numbers } from './types';

/** "40% complete, 2 missing", or null when neither was entered. */
export function progressText({ percent_complete, missing_work }: Omit<Numbers, 'grade'>): string | null {
  const parts = [
    percent_complete !== null && `${percent_complete}% complete`,
    missing_work !== null && (missing_work === 0 ? 'nothing missing' : `${missing_work} missing`),
  ].filter(Boolean);
  const text = parts.join(', ');
  return text === '' ? null : text[0].toUpperCase() + text.slice(1);
}

const last = (course: Course, box: Box) => course.known[box].at(0) ?? null;

/** What is known now, from whichever day it is. */
export const numbersNow = (course: Course): Numbers => ({
  grade: last(course, 'grade')?.value ?? null,
  percent_complete: last(course, 'percent_complete')?.value ?? null,
  missing_work: last(course, 'missing_work')?.value ?? null,
});

/** "Tuesday 29 December", the day the last grade is from. Null when there is no grade yet. */
export function gradeDay(course: Course, today: Day): string | null {
  const day = last(course, 'grade')?.day;
  if (day === undefined) return null;
  return day === today ? 'Today' : fullDate(day, today);
}

/** What goes under the last numbers: only what is older than the last grade, so that nothing stands there twice. */
export function beforeLast(course: Course): Grade[] {
  const day = last(course, 'grade')?.day ?? course.grades.at(0)?.day;
  return course.grades.filter((one) => day !== undefined && one.day < day);
}

/** One line for each student, such as "English 68, Math 65", in the order in which they came. */
export function byStudent(low: readonly LowGrade[]): { studentId: string; text: string }[] {
  const ids = [...new Set(low.map(({ student_id }) => student_id))];
  return ids.map((studentId) => ({
    studentId,
    text: low.filter(({ student_id }) => student_id === studentId).map(({ course, grade }) => `${course} ${grade}`).join(', '),
  }));
}
