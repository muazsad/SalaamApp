// The words and the rules of reporting an absence, from section 18 of docs/SPEC.md.

import { breakText } from '@/features/people/wording';
import type { Day } from '@/lib/dates';

import type { Report, ReportRow, ReportStatus } from './types';

export const MAX_REASON = 200;

/** "Today", or "Monday 4 January to Friday 8 January". */
export const daysText = ({ first_day, last_day }: Pick<ReportRow, 'first_day' | 'last_day'>, today: Day): string =>
  first_day === today && last_day === today ? 'Today' : breakText({ starts_on: first_day, ends_on: last_day }, today);

/** What a parent reads. */
export const ANSWERS: Record<ReportStatus, string> = {
  waiting: 'The school has not answered yet.',
  excused: 'Excused.',
  not_excused: 'Not excused.',
};

/** What an admin reads, after the days and the reason. */
export const DECISIONS: Record<ReportStatus, string> = { waiting: 'Waiting for your answer', excused: 'Excused', not_excused: 'Not excused' };

/** "Today: Fever. Waiting for your answer" */
export const reportLine = ({ reason, status, ...days }: Report, today: Day): string =>
  `${daysText(days, today)}: ${reason.replace(/\.$/, '')}. ${DECISIONS[status]}`;

/** Until the school has decided, and after that as long as the first day is still to come. */
export const canTakeBack = ({ status, first_day }: Report, today: Day): boolean => status === 'waiting' || first_day > today;

/** What is still missing, in the words of the button. Null when it can be sent. */
export const missingFromReport = ({ reason }: ReportRow): string | null => (reason.trim() === '' ? 'Write the reason' : null);

/** A new first day after the last one moves the last one along, so that one day takes one choice. */
export const startingOn = ({ last_day }: ReportRow, first_day: Day): Partial<ReportRow> => (last_day < first_day ? { first_day, last_day: first_day } : { first_day });
