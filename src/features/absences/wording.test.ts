import type { Report } from './types';
import { canTakeBack, daysText, missingFromReport, reportLine, startingOn } from './wording';

const TODAY = '2026-12-30';
const report: Report = { id: 'a', first_day: TODAY, last_day: TODAY, reason: 'Fever', status: 'waiting' };

test('the days are said in words', () => {
  expect(daysText(report, TODAY)).toBe('Today');
  expect(daysText({ ...report, last_day: '2026-12-31' }, TODAY)).toBe('Wednesday 30 December to Thursday 31 December');
  expect(reportLine({ ...report, reason: 'A fever.' }, TODAY)).toBe('Today: A fever. Waiting for your answer');
});

test('a report can be taken back until the school has decided, or until its first day', () => {
  expect(canTakeBack(report, TODAY)).toBe(true);
  expect(canTakeBack({ ...report, status: 'excused' }, TODAY)).toBe(false);
  expect(canTakeBack({ ...report, status: 'not_excused', first_day: '2026-12-31', last_day: '2026-12-31' }, TODAY)).toBe(true);
});

test('a report needs a reason, and never ends before it starts', () => {
  expect(missingFromReport({ ...report, reason: '  ' })).toBe('Write the reason');
  expect(missingFromReport(report)).toBeNull();
  expect(startingOn(report, '2027-01-04')).toEqual({ first_day: '2027-01-04', last_day: '2027-01-04' });
  expect(startingOn({ ...report, last_day: '2027-01-08' }, '2027-01-04')).toEqual({ first_day: '2027-01-04' });
});
