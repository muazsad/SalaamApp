// Lines that count, the student's pace and the estimated finish. Staff only.

import type { AttendanceStatus } from '@/features/attendance/status';
import { PAGES } from '@/features/quran/lines';
import { addDays, type Day } from '@/lib/dates';

import type { Result } from './wording';

const PACE_DAYS = 28; // the last four weeks, today included

/** The first day that counts for the pace. */
export const paceStarts = (today: Day): Day => addDays(today, 1 - PACE_DAYS);

export type SabaqLines = { day: Day; lines: number | null; result: Result };
export type Attendance = { day: Day; status: AttendanceStatus };

/** Total sabaq lines. Lines marked Fail do not count, because the student recites them again. */
export function countedLines(sabaqs: readonly SabaqLines[]): number {
  return sabaqs.reduce((sum, { lines, result }) => (result === 'fail' ? sum : sum + (lines ?? 0)), 0);
}

/** Lines a day over the last four weeks, for the days the student came. Null if there were none. */
export function linesPerDay(
  sabaqs: readonly SabaqLines[],
  attendance: readonly Attendance[],
  today: Day,
): number | null {
  const recent = ({ day }: { day: Day }) => day >= paceStarts(today) && day <= today;
  const attended = attendance.filter((a) => recent(a) && (a.status === 'present' || a.status === 'late'));
  return attended.length === 0 ? null : countedLines(sabaqs.filter(recent)) / attended.length;
}

type FinishInput = {
  finishedJuz: number; // how many
  linesPerPage: number | null;
  linesPerDay: number | null;
  studyDaysPerYear: number;
};

/** Years until the student finishes, or null when the print or the pace is not known. */
export function yearsToFinish({ finishedJuz, linesPerPage, linesPerDay, studyDaysPerYear }: FinishInput): number | null {
  if (linesPerPage === null || !(linesPerPage in PAGES) || !linesPerDay) return null;
  const linesLeft = ((30 - finishedJuz) / 30) * PAGES[linesPerPage] * linesPerPage;
  return linesLeft / linesPerDay / studyDaysPerYear;
}

/** "4 years 3 months" */
export function yearsText(years: number): string {
  const months = Math.round(years * 12);
  if (months === 0) return 'Less than a month';
  return [count(Math.floor(months / 12), 'year'), count(months % 12, 'month')].filter(Boolean).join(' ');
}

const count = (n: number, word: string) => (n === 0 ? '' : `${n} ${word}${n === 1 ? '' : 's'}`);
