// The words of the daily summary, from section 16 of docs/SPEC.md.

import { count, listed } from '@/features/people/wording';
import { type Day, weekday } from '@/lib/dates';

import type { ClassProgress, Today } from './types';

export const isDone = ({ no_attendance, no_lesson }: ClassProgress): boolean => no_attendance === 0 && no_lesson.length === 0;

const MOST_NAMES = 3; // as many as fit on a line or two. The rest are counted.

const namesText = (names: readonly string[]): string =>
  names.length > MOST_NAMES + 1 ? `${names.slice(0, MOST_NAMES).join(', ')} and ${names.length - MOST_NAMES} more` : listed(names);

/** "Ustadh Kareem. Attendance missing for 2 students. No lesson yet: Musa and Yusuf" */
export function progressText({ teachers, no_attendance, no_lesson }: ClassProgress): string {
  const all = [listed(teachers) || 'No teacher'];
  if (no_attendance > 0) all.push(`Attendance missing for ${count(no_attendance, 'student')}`);
  if (no_lesson.length > 0) all.push(`No lesson yet: ${namesText(no_lesson)}`);
  return all.join('. ');
}

/** Why nobody has anything to enter, or null on a school day. */
export function noSchoolText({ school_break }: Today, schoolDays: readonly number[], today: Day): string | null {
  if (school_break !== null) return `No school today: ${school_break}.`;
  return schoolDays.includes(weekday(today)) ? null : 'No school today.';
}
