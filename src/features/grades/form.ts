// The grade form as plain functions: what is filled in, what was changed, what is missing and where Save goes.
// The components only draw this.

import type { Day } from '@/lib/dates';

import type { Box, Course, Grade, Numbers } from './types';

/** In the order in which they stand next to each other. */
export const BOXES: readonly Box[] = ['grade', 'percent_complete', 'missing_work'];
export const BOX_NAMES: Record<Box, string> = { grade: 'Grade', percent_complete: '% complete', missing_work: 'Missing work' };
const MOST: Numbers = { grade: 100, percent_complete: 100, missing_work: 999 };

/** What is in the boxes, as it was typed. */
export type Draft = Record<Box, string>;

export const gradeOf = (course: Course, day: Day): Grade | null => course.grades.find((one) => one.day === day) ?? null;

/** The boxes show what was entered today, and are empty otherwise. */
export const startDraft = (course: Course, today: Day): Draft => {
  const saved = gradeOf(course, today);
  const text = (box: Box) => saved?.[box]?.toString() ?? '';
  return { grade: text('grade'), percent_complete: text('percent_complete'), missing_work: text('missing_work') };
};

/** The last number before today, which stands under its box. */
export const lastBefore = (course: Course, box: Box, today: Day): number | null =>
  course.known[box].find(({ day }) => day < today)?.value ?? null;

/**
 * The number in a box. Null when it is empty, and undefined when it cannot be right. A grade may have
 * decimals, with a point or a comma, and is rounded to one. The other two are whole.
 */
export function readBox(box: Box, text: string): number | null | undefined {
  const typed = text.trim().replace(',', '.');
  if (typed === '') return null;
  if (!(box === 'grade' ? /^(\d+\.?\d*|\.\d+)$/ : /^\d+$/).test(typed)) return undefined;
  const value = Number(typed);
  return value > MOST[box]! ? undefined : Math.round(value * 10) / 10;
}

/** As it is saved, so that "85.0" is no other grade than "85". What cannot be right stays as it was typed. */
export function tidyDraft(draft: Draft): Draft {
  const tidy = (box: Box) => {
    const value = readBox(box, draft[box]);
    return value === undefined ? draft[box].trim() : (value?.toString() ?? '');
  };
  return { grade: tidy('grade'), percent_complete: tidy('percent_complete'), missing_work: tidy('missing_work') };
}

/** The boxes that were changed, as numbers. One that was emptied is null. */
export const numbersOf = (changes: Partial<Draft>): Partial<Numbers> =>
  Object.fromEntries(BOXES.flatMap((box) => (changes[box] === undefined ? [] : [[box, readBox(box, changes[box])]])));

export const sameDraft = (a: Draft, b: Draft): boolean => BOXES.every((box) => a[box] === b[box]);

/** What is still missing, in the words of the Save button. Null when it can be saved. */
export function missing(draft: Draft, isSaved: boolean): string | null {
  const wrong = BOXES.find((box) => readBox(box, draft[box]) === undefined);
  if (wrong) return `${BOX_NAMES[wrong]}: 0 to ${MOST[wrong]}${wrong === 'grade' ? '' : ', a whole number'}`;
  if (BOXES.some((box) => readBox(box, draft[box]) !== null)) return null;
  return isSaved ? 'Enter a number, or delete this grade' : 'Enter a grade';
}

/** Save goes on to the next school class without a grade today, and round to the ones before. Null when all are done. */
export function nextCourse(courses: readonly Course[], savedId: string, today: Day): Course | null {
  const at = courses.findIndex(({ id }) => id === savedId);
  const others = [...courses.slice(at + 1), ...courses.slice(0, Math.max(at, 0))];
  return others.find((course) => gradeOf(course, today) === null) ?? null;
}
