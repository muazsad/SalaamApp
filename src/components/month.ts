// The weeks of a month, for choosing a day on a calendar.
import { addDays, type Day, weekday } from '@/lib/dates';

/** The first day of the month this day is in. */
export const monthOf = (day: Day): Day => `${day.slice(0, 7)}-01`;

/** The first day of the month after, or of the month before. */
export const nextMonth = (month: Day): Day => monthOf(addDays(month, 31));
export const monthBefore = (month: Day): Day => monthOf(addDays(month, -1));

/** Weeks from Monday to Sunday, with null for the days that belong to another month. */
export function weeksOf(month: Day): (Day | null)[][] {
  const monday = addDays(month, 1 - weekday(month));
  const weeks: (Day | null)[][] = [];
  for (let start = monday; start < nextMonth(month); start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, n) => addDays(start, n)).map((day) => (monthOf(day) === month ? day : null)));
  }
  return weeks;
}

/** "January 2027" */
export const monthText = (month: Day): string =>
  new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(month));
