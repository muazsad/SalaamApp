import { dayToOpen, daysToTap, fullDate, mondayOf, shortDate, shortWeekday, sundayOf } from './days';
import type { Lesson, Week } from './types';

const SCHOOL_DAYS = [1, 2, 3, 4, 6]; // Monday to Thursday, and Saturday
const MONDAY = '2026-12-28';
const lesson = (day: string): Lesson => ({ id: day, day, kind: 'dhor', slot: 1, juz: 2, quarters: [1], result: 'good', note: null, teacher: null });
const week = (lessons: string[], attendance: Week['attendance'] = []): Week => ({ lessons: lessons.map(lesson), attendance });

test('a week runs from Monday to Sunday, also into a new year', () => {
  for (const day of ['2026-12-28', '2026-12-31', '2027-01-03']) {
    expect([mondayOf(day), sundayOf(day)]).toEqual(['2026-12-28', '2027-01-03']);
  }
  expect(mondayOf('2027-01-04')).toBe('2027-01-04');
});

describe('the days to tap', () => {
  test('are the school days', () => {
    const days = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-02'];
    expect(daysToTap(MONDAY, SCHOOL_DAYS, undefined)).toEqual(days);
    expect(daysToTap(MONDAY, SCHOOL_DAYS, week(['2026-12-29']))).toEqual(days);
  });
  test('also hold any other day with something recorded', () => {
    const days = daysToTap(MONDAY, SCHOOL_DAYS, week(['2027-01-01'], [{ day: '2027-01-03', status: 'late', arrived_at: null }]));
    expect(days.slice(-3)).toEqual(['2027-01-01', '2027-01-02', '2027-01-03']);
  });
});

describe('the day a week opens on', () => {
  const days = daysToTap(MONDAY, SCHOOL_DAYS, undefined);
  test.each([
    ['the latest lesson', week(['2026-12-29', '2026-12-28']), '2026-12-29'],
    ['a later absence', week(['2026-12-28'], [{ day: '2026-12-30', status: 'absent', arrived_at: null }]), '2026-12-30'],
    ['a later excused day', week(['2026-12-28'], [{ day: '2026-12-30', status: 'excused', arrived_at: null }]), '2026-12-30'],
    ['not a day the child was only present', week(['2026-12-28'], [{ day: '2026-12-30', status: 'present', arrived_at: null }]), '2026-12-28'],
    ['the last school day so far when nothing was recorded', week([]), '2026-12-30'],
  ])('%s', (_what, given, day) => {
    expect(dayToOpen(days, given, '2026-12-30')).toBe(day);
  });
  test('is none before the first school day of a week', () => {
    expect(dayToOpen(daysToTap(MONDAY, [3, 4], undefined), week([]), '2026-12-29')).toBeNull();
  });
});

test('dates in words', () => {
  expect([shortWeekday('2027-01-02'), shortDate('2027-01-02')]).toEqual(['Sat', '2 Jan']);
  expect(fullDate('2026-12-30', '2026-12-31')).toBe('Wednesday 30 December');
  expect(fullDate('2026-12-30', '2027-01-04')).toBe('Wednesday 30 December 2026');
});
