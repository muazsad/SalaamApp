// A week of a student's lessons, the way the record book has it: a row for each school day, and in it
// each part of the lesson. From section 4 of docs/SPEC.md.

import type { AttendanceStatus } from '@/features/attendance/status';
import { daysToTap } from '@/features/children/days';
import { linesText } from '@/features/children/progress';
import { inOrder, nameOf } from '@/features/recitations/wording';
import { countedLines } from '@/features/recitations/pace';
import { mistakesText, portionText, RESULT_WORDS, type Result } from '@/features/recitations/wording';
import type { Day } from '@/lib/dates';

import type { StaffWeek } from './types';

export type BookLine = {
  id: string;
  name: string;
  /** "An-Nisa 75 to 76" */
  portion: string;
  /** "7 lines, 2 mistakes", or null when there is neither. */
  counts: string | null;
  result: Result;
  word: string;
  /** The note to the parents, after the name of whoever wrote it. */
  note: string | null;
};

export type BookDay = { day: Day; status: AttendanceStatus | null; lines: BookLine[] };

/** The days of the week up to today, with everything recorded on each. */
export const bookDays = (monday: Day, schoolDays: readonly number[], week: StaffWeek, today: Day): BookDay[] =>
  daysToTap(monday, schoolDays, week)
    .filter((day) => day <= today)
    .map((day) => {
      const lessons = week.lessons.filter((lesson) => lesson.day === day).sort(inOrder);
      return {
        day,
        status: week.attendance.find((one) => one.day === day)?.status ?? null,
        lines: lessons.map((lesson) => ({
          id: lesson.id,
          name: nameOf(lesson, lessons),
          portion: portionText(lesson),
          counts: [lesson.lines === null ? null : linesText(lesson.lines), mistakesText(lesson.mistakes)].filter(Boolean).join(', ') || null,
          result: lesson.result,
          word: RESULT_WORDS[lesson.result].teachers,
          note: lesson.note && `${lesson.teacher ?? 'Teacher'}: ${lesson.note}`,
        })),
      };
    });

/** The week's total sabaq lines. Lines marked Fail do not count, because they are recited again. */
export function weekTotal({ lessons }: StaffWeek): { text: string; leftOut: boolean } {
  const sabaqs = lessons.filter(({ kind }) => kind === 'sabaq');
  return { text: linesText(countedLines(sabaqs)), leftOut: sabaqs.some(({ result }) => result === 'fail') };
}
