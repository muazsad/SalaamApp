// Days are kept as text such as "2026-12-31", which is how the database stores a date. Text in this
// shape can be compared with < and >, and no time zone can move it to the day before.
//
// The app and the Edge Functions both load this file, so it imports nothing. The app loads it through
// src/lib/dates.ts.
//
// This uses Intl instead of @date-fns/tz: that package needs a large set of polyfills in Hermes,
// the engine that runs the app on a phone. Intl's format() works there without any.

export type Day = string;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** What day it is at the school, whatever the phone's clock is set to. */
export function schoolToday(timeZone: string, now: Date = new Date()): Day {
  const text = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) throw new Error(`Could not read the date in ${timeZone}.`);
  return `${match[3]}-${match[1]}-${match[2]}`;
}

/** What the clock at the school shows, such as "17:00". Text in this shape can be compared as well. */
export const schoolClock = (timeZone: string, now: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);

/** The day a number of days later, or earlier when the number is negative. */
export function addDays(day: Day, days: number): Day {
  return new Date(Date.parse(day) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Days from one day to another, for "days since it was last heard". */
export function daysBetween(from: Day, to: Day): number {
  return (Date.parse(to) - Date.parse(from)) / MS_PER_DAY; // both are midnight UTC, so always whole
}

/** 1 for Monday to 7 for Sunday, as in `school_settings.school_days`. */
export const weekday = (day: Day): number => new Date(day).getUTCDay() || 7;

/** "Wednesday 30 December" */
export function dayText(day: Day): string {
  const date = new Date(day); // midnight UTC, so it is read back in UTC
  const name = (part: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...part, timeZone: 'UTC' }).format(date);
  return `${name({ weekday: 'long' })} ${date.getUTCDate()} ${name({ month: 'long' })}`;
}
