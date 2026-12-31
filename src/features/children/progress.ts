// The numbers on the progress screen.

import { countedLines } from '@/features/recitations/pace';
import { addDays, type Day } from '@/lib/dates';

import { mondayOf, shortDate, sundayOf } from './days';
import type { Progress } from './types';

const WEEKS = 8;

/** The Monday the last eight weeks start on. This week is one of them. */
export const firstWeek = (today: Day): Day => addDays(mondayOf(today), -7 * (WEEKS - 1));

export type WeekLines = { monday: Day; label: string; lines: number };

/** Sabaq lines for each of the last eight weeks, this week first. Lines marked Fail do not count. */
export const weeklyLines = (sabaqs: Progress['sabaqs'], today: Day): WeekLines[] =>
  Array.from({ length: WEEKS }, (_, n) => {
    const monday = addDays(mondayOf(today), -7 * n);
    const sunday = sundayOf(monday);
    return {
      monday,
      label: n === 0 ? 'This week' : `${shortDate(monday)} to ${shortDate(sunday)}`,
      lines: countedLines(sabaqs.filter(({ day }) => day >= monday && day <= sunday)),
    };
  });

export const linesText = (lines: number) => (lines === 0 ? 'None' : lines === 1 ? '1 line' : `${lines} lines`);

export type JuzState = 'finished' | 'current' | 'not_yet';

/** All 30 juz. A finished one stays finished, also when it is still set as the current one. */
export const juzStates = ({ finished, current_juz }: Pick<Progress, 'finished' | 'current_juz'>): { juz: number; state: JuzState }[] =>
  Array.from({ length: 30 }, (_, n) => {
    const juz = n + 1;
    if (finished.some((one) => one.juz === juz)) return { juz, state: 'finished' };
    return { juz, state: juz === current_juz ? 'current' : 'not_yet' };
  });
