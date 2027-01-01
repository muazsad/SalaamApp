// Times of the day, as the database gives them: "17:00:00", on the school's clock.

import { now } from './clock';
import { schoolClock } from './dates';

/** A time goes up and down by a quarter of an hour. */
const QUARTER = 15;
export const LAST_QUARTER = (24 * 60) / QUARTER - 1;

/** "17:00:00" is 68 quarters of an hour after midnight. */
export function quartersOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours * 60 + minutes) / QUARTER;
}

export function timeOf(quarters: number): string {
  const minutes = Math.round(quarters * QUARTER);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}:00`;
}

/** The time at the school, such as "08:25:00". */
export const schoolTime = (timeZone: string): string => `${schoolClock(timeZone, now())}:00`;

/** "5:00 pm" */
export function clockText(time: string): string {
  const [hours, minutes] = time.split(':');
  return `${Number(hours) % 12 || 12}:${minutes} ${Number(hours) < 12 ? 'am' : 'pm'}`;
}
