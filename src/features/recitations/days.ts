import { addDays, type Day } from '@/lib/dates';

/** Today and the days before it, newest first, or the days after today. A lesson is never in the future. */
export const daysFrom = (today: Day, direction: 'earlier' | 'later', count: number): Day[] =>
  Array.from({ length: count }, (_, n) => (direction === 'earlier' ? addDays(today, -n) : addDays(today, n + 1)));
