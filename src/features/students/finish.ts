// The words for a student's pace and estimated finish, from section 3 of docs/SPEC.md. Staff only.

import { linesPerDay, yearsText, yearsToFinish } from '@/features/recitations/pace';
import type { Day } from '@/lib/dates';

import type { Setup, StudentDetails } from './types';

type Input = Pick<StudentDetails, 'finished' | 'sabaqs' | 'attendance'> & { setup: Setup; studyDaysPerYear: number; today: Day };

export function paceAndFinish({ setup, finished, sabaqs, attendance, studyDaysPerYear, today }: Input): { pace: string; finish: string } {
  const lines = linesPerDay(sabaqs, attendance, today);
  const pace = lines ? `${paceText(lines)} over the last four weeks` : 'No sabaq lines in the last four weeks';
  if (finished.length === 30) return { pace, finish: 'All 30 juz are finished' };
  if (setup.lines_per_page === null) return { pace, finish: 'Not known for another print' };
  const years = yearsToFinish({ finishedJuz: finished.length, linesPerPage: setup.lines_per_page, linesPerDay: lines, studyDaysPerYear });
  if (years === null) return { pace, finish: 'Not known without a pace' };
  const time = yearsText(years);
  return { pace, finish: time.startsWith('Less') ? 'In less than a month' : `In about ${time}` };
}

/** "6.5 lines a day" */
function paceText(lines: number): string {
  const rounded = Math.max(0.1, Math.round(lines * 10) / 10);
  return rounded === 1 ? '1 line a day' : `${rounded} lines a day`;
}
