import { addDays, dayText, daysBetween, schoolToday, weekday } from './dates';

const NEW_YORK = 'America/New_York';

describe('today at the school', () => {
  test.each([
    ['one second before midnight in winter', '2027-01-07T04:59:59Z', '2027-01-06'],
    ['midnight in winter', '2027-01-07T05:00:00Z', '2027-01-07'],
    ['one second before midnight in summer', '2027-07-07T03:59:59Z', '2027-07-06'],
    ['midnight in summer', '2027-07-07T04:00:00Z', '2027-07-07'],
    ['one second before midnight on New Year’s Eve', '2027-01-01T04:59:59Z', '2026-12-31'],
    ['midnight at the start of the day the clocks go forward', '2027-03-14T05:00:00Z', '2027-03-14'],
    ['one second before midnight on the day the clocks go forward', '2027-03-15T03:59:59Z', '2027-03-14'],
    ['midnight after the day the clocks go forward', '2027-03-15T04:00:00Z', '2027-03-15'],
    ['one second before midnight on the day the clocks go back', '2027-11-08T04:59:59Z', '2027-11-07'],
    ['midnight after the day the clocks go back', '2027-11-08T05:00:00Z', '2027-11-08'],
  ])('%s', (_, now, day) => {
    expect(schoolToday(NEW_YORK, new Date(now))).toBe(day);
  });

  test('follows the time zone it is given, at the same moment', () => {
    const now = new Date('2027-01-06T12:00:00Z');
    expect(schoolToday('Pacific/Auckland', now)).toBe('2027-01-07');
    expect(schoolToday(NEW_YORK, now)).toBe('2027-01-06');
  });

  test('refuses a time zone that does not exist', () => {
    expect(() => schoolToday('America/Springfield')).toThrow();
  });
});

test('counting days is not thrown off by months, leap days or the clocks changing', () => {
  expect(addDays('2027-01-06', 1)).toBe('2027-01-07');
  expect(addDays('2027-01-28', -28)).toBe('2026-12-31');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addDays('2027-03-14', 1)).toBe('2027-03-15');
  expect(daysBetween('2027-03-13', '2027-03-15')).toBe(2);
  expect(daysBetween('2027-11-06', '2027-11-08')).toBe(2);
  expect(daysBetween('2027-01-06', '2027-01-06')).toBe(0);
});

test('days in words, and the number of the weekday', () => {
  expect(dayText('2027-01-06')).toBe('Wednesday 6 January');
  expect(dayText('2026-12-31')).toBe('Thursday 31 December');
  expect([weekday('2026-12-28'), weekday('2027-01-03')]).toEqual([1, 7]); // Monday, Sunday
});
