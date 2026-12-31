import { now, setClock } from './clock';
import { schoolToday } from './dates';

const NOON = Date.parse('2026-12-31T17:00:00Z'); // noon at the school

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test.each([
  ['a day behind', '2026-12-30T17:00:00Z'],
  ['a day ahead', '2027-01-01T17:00:00Z'],
  ['a year behind', '2025-12-31T17:00:00Z'],
])('a phone whose clock is %s still knows what day it is at the school', (_, phone) => {
  jest.setSystemTime(new Date(phone));
  setClock(new Date(NOON).toISOString(), Date.now(), Date.now());
  expect(schoolToday('America/New_York', now())).toBe('2026-12-31');
  jest.advanceTimersByTime(12 * 60 * 60 * 1000);
  expect(schoolToday('America/New_York', now())).toBe('2027-01-01');
});

test('a slow answer moves the clock by no more than half the wait', () => {
  jest.setSystemTime(NOON);
  setClock(new Date(NOON + 1000).toISOString(), NOON, NOON + 2000);
  expect(now().getTime()).toBe(NOON);
});
