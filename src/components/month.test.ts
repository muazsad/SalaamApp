import { monthBefore, monthOf, monthText, nextMonth, weeksOf } from './month';

test('the months around a day, also over the end of a year', () => {
  expect(monthOf('2026-12-31')).toBe('2026-12-01');
  expect(nextMonth('2026-12-01')).toBe('2027-01-01');
  expect(nextMonth('2027-01-01')).toBe('2027-02-01');
  expect(nextMonth('2027-02-01')).toBe('2027-03-01');
  expect(monthBefore('2027-03-01')).toBe('2027-02-01');
  expect(monthBefore('2027-01-01')).toBe('2026-12-01');
  expect(monthText('2027-01-01')).toBe('January 2027');
});

test('every day of a month is there once, in weeks from Monday to Sunday', () => {
  const january = weeksOf('2027-01-01'); // starts on a Friday and ends on a Sunday
  expect(january).toHaveLength(5);
  expect(january[0]).toEqual([null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
  expect(january.at(-1)?.at(-1)).toBe('2027-01-31');
  expect(weeksOf('2027-02-01')).toHaveLength(4); // 28 days from a Monday
  for (const [month, days] of [['2028-02-01', 29], ['2027-05-01', 31], ['2026-11-01', 30]] as const) {
    expect(weeksOf(month).every((week) => week.length === 7)).toBe(true);
    expect(weeksOf(month).flat().filter(Boolean)).toHaveLength(days);
  }
});
