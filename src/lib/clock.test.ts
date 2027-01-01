import { now, onClockChange, setClock } from './clock';
import { schoolToday } from './dates';

const NOON = '2026-12-31T17:00:00.000Z'; // noon at the school
const HOUR = 60 * 60 * 1000;
const today = () => schoolToday('America/New_York', now());

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe.each([
  ['a day behind', '2026-12-30T17:00:00Z'],
  ['a day ahead', '2027-01-01T17:00:00Z'],
  ['a year behind', '2025-12-31T17:00:00Z'],
])('on a phone whose clock is %s', (_, phone) => {
  beforeEach(() => {
    jest.setSystemTime(new Date(phone));
    setClock(NOON, 0);
  });

  test('the app still knows what day it is at the school', () => {
    expect(today()).toBe('2026-12-31');
    jest.advanceTimersByTime(12 * HOUR);
    expect(today()).toBe('2027-01-01');
  });

  test('the phone correcting itself never turns the time back', () => {
    jest.advanceTimersByTime(HOUR);
    jest.setSystemTime(Date.parse(NOON) + HOUR);
    expect(now().getTime()).toBeGreaterThanOrEqual(Date.parse(NOON) + HOUR);
  });
});

test('a clock that is set back while the app is open changes nothing', () => {
  jest.setSystemTime(new Date('2027-01-01T17:00:00Z')); // a day ahead
  setClock(NOON, 0);
  jest.advanceTimersByTime(5000);
  jest.setSystemTime(Date.parse(NOON) + 5000);
  expect(now().toISOString()).toBe('2026-12-31T17:00:05.000Z');
  jest.advanceTimersByTime(5000);
  expect(now().toISOString()).toBe('2026-12-31T17:00:10.000Z');
});

test('the time that the phone slept counts, although the app stood still', () => {
  jest.setSystemTime(new Date(NOON));
  setClock(NOON, 0);
  jest.setSystemTime(Date.parse(NOON) + 20 * HOUR); // only the clock went on
  expect(today()).toBe('2027-01-01');
});

test('a slow answer moves the clock by no more than half the wait', () => {
  jest.setSystemTime(Date.parse(NOON) + 1000);
  setClock(NOON, 2000);
  expect(now().getTime()).toBe(Date.parse(NOON) + 1000);
});

test('who listens is told when the server has said the time, until they stop', () => {
  const hear = jest.fn();
  const stop = onClockChange(hear);
  setClock(NOON, 0);
  stop();
  setClock(NOON, 0);
  expect(hear).toHaveBeenCalledTimes(1);
});
