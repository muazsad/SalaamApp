// The made-up school is made for the day on which it is loaded: who is absent today, and how long ago each lesson
// was. The checks go by the day on which they run. Around midnight at the school these are not always the same.
import { schoolClock, schoolToday } from '../functions/_shared/dates.ts';

const NEW_YORK = 'America/New_York'; // where the made-up school is
const MINUTE = 60_000;
const LONGEST = 3 * MINUTE; // longer than any of the checks takes

/** How long to wait, in milliseconds, so that it does not become midnight while a check runs. */
export function waitForMidnight(now: Date): number {
  const [hours, minutes] = schoolClock(NEW_YORK, now).split(':').map(Number);
  const left = (24 * 60 - hours * 60 - minutes) * MINUTE - (now.getTime() % MINUTE);
  return left > LONGEST ? 0 : left;
}

/** Whether the school was loaded on another day than this one. */
export const isOld = (loaded: Date, now: Date): boolean => schoolToday(NEW_YORK, loaded) !== schoolToday(NEW_YORK, now);
