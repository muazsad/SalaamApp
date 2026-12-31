// Which week and which day the daily record shows.

import { addDays, dayText, weekday, type Day } from '@/lib/dates';

import type { Week } from './types';

/** The Monday of the week this day is in. */
export const mondayOf = (day: Day): Day => addDays(day, 1 - weekday(day));

export const sundayOf = (day: Day): Day => addDays(mondayOf(day), 6);

/**
 * The days to tap in a week: the school days, and any other day on which something was recorded, so
 * that a lesson made up on a Friday can still be opened.
 */
export function daysToTap(monday: Day, schoolDays: readonly number[], week: Week | undefined): Day[] {
  const recorded = new Set([...(week?.lessons ?? []), ...(week?.attendance ?? [])].map(({ day }) => day));
  return Array.from({ length: 7 }, (_, n) => addDays(monday, n)).filter(
    (day) => schoolDays.includes(weekday(day)) || recorded.has(day),
  );
}

/**
 * The day a week opens on: the latest with a lesson or an absence. Being present is not enough, or
 * the record would open on a morning whose lessons have not been entered yet. Without any, it is the
 * last of the days that is not in the future. Null when there is none, early in a new week.
 */
export function dayToOpen(days: readonly Day[], week: Week, today: Day): Day | null {
  const away = week.attendance.filter(({ status }) => status === 'absent' || status === 'excused');
  const latest = [...week.lessons, ...away].map(({ day }) => day).sort().at(-1);
  return latest ?? days.filter((day) => day <= today).at(-1) ?? null;
}

const inUtc = (day: Day, parts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { ...parts, timeZone: 'UTC' }).format(new Date(day));

/** "Mon" */
export const shortWeekday = (day: Day) => inUtc(day, { weekday: 'short' });

export const dayOfMonth = (day: Day) => String(new Date(day).getUTCDate());

/** "28 Dec" */
export const shortDate = (day: Day) => `${dayOfMonth(day)} ${inUtc(day, { month: 'short' })}`;

/** "Wednesday 30 December", with the year when it is not this year. */
export function fullDate(day: Day, today: Day): string {
  const year = day.slice(0, 4);
  return year === today.slice(0, 4) ? dayText(day) : `${dayText(day)} ${year}`;
}
