import { isOld, waitForMidnight } from './school-day';

const at = (time: string) => new Date(time);

test.each([
  ['in the afternoon', '2027-01-01T20:00:00Z', 0],
  ['more than three minutes before midnight', '2027-01-01T04:56:59.999Z', 0],
  ['three minutes before', '2027-01-01T04:57:00Z', 180_000],
  ['a moment before', '2027-01-01T04:59:59.500Z', 500],
  ['at midnight', '2027-01-01T05:00:00Z', 0],
  ['a moment before, in summer', '2026-07-01T03:59:30Z', 30_000],
  ['an hour later, in summer', '2026-07-01T04:59:30Z', 0],
])('a check that starts %s waits for midnight when it is near', (_, now, wait) => {
  expect(waitForMidnight(at(now))).toBe(wait);
});

test('a school is old when it was loaded before midnight in New York, and not by another clock', () => {
  // As it went on 1 January 2027, when a check on GitHub failed.
  expect(isOld(at('2027-01-01T04:59:30Z'), at('2027-01-01T05:00:05Z'))).toBe(true);
  expect(isOld(at('2026-12-31T23:59:30Z'), at('2027-01-01T00:00:05Z'))).toBe(false);
});
