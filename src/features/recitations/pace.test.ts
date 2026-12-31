import { countedLines, linesPerDay, yearsText, yearsToFinish } from './pace';

describe('estimated finish, worked cases', () => {
  // The spec's own numbers, for a whole Quran at the default 200 study days a year.
  test.each([
    [13, 13, '4 years 3 months', '4 years 3 months'],
    [13, 39, '1 year 5 months', '1 year 6 months'],
    [15, 10, '4 years 7 months', '4 years 6 months'],
  ])('%i-line print, %i lines a day', (linesPerPage, pace, app, book) => {
    const years = yearsToFinish({ finishedJuz: 0, linesPerPage, linesPerDay: pace, studyDaysPerYear: 200 });
    expect(yearsText(years!)).toBe(app);
    const [bookYears, bookMonths] = book.match(/\d+/g)!.map(Number);
    expect(Math.abs(Math.round(years! * 12) - (bookYears * 12 + bookMonths))).toBeLessThanOrEqual(1);
  });
});

describe('estimated finish, edges', () => {
  const input = { finishedJuz: 0, linesPerPage: 13, linesPerDay: 13, studyDaysPerYear: 200 };

  test('half the juz finished leaves half the time', () => {
    expect(yearsToFinish({ ...input, finishedJuz: 15 })).toBeCloseTo(yearsToFinish(input)! / 2);
  });

  test('no estimate without a known print or a pace', () => {
    expect(yearsToFinish({ ...input, linesPerPage: null })).toBeNull();
    expect(yearsToFinish({ ...input, linesPerPage: 12 })).toBeNull(); // a print whose pages are not known
    expect(yearsToFinish({ ...input, linesPerDay: null })).toBeNull();
    expect(yearsToFinish({ ...input, linesPerDay: 0 })).toBeNull();
  });

  test.each([
    [1, '1 year'],
    [2, '2 years'],
    [1 / 12, '1 month'],
    [1.99, '2 years'], // never "1 year 12 months"
    [0.01, 'Less than a month'],
  ])('%f years reads as %s', (years, text) => {
    expect(yearsText(years)).toBe(text);
  });
});

describe('lines that count', () => {
  const today = '2027-01-28';

  test('Fail does not count, Mistakes does', () => {
    expect(
      countedLines([
        { day: today, lines: 7, result: 'good' },
        { day: today, lines: 5, result: 'mistakes' },
        { day: today, lines: 9, result: 'fail' },
      ]),
    ).toBe(12);
  });

  test('pace is the last four weeks of lines, divided by the days attended', () => {
    const sabaqs = [
      { day: '2026-12-31', lines: 100, result: 'good' }, // 28 days ago: one day too old
      { day: '2027-01-01', lines: 8, result: 'good' },
      { day: '2027-01-27', lines: 50, result: 'fail' },
      { day: today, lines: 4, result: 'mistakes' },
    ] as const;
    const attendance = [
      { day: '2026-12-31', status: 'present' },
      { day: '2027-01-01', status: 'present' },
      { day: '2027-01-02', status: 'absent' },
      { day: '2027-01-04', status: 'excused' },
      { day: '2027-01-27', status: 'late' },
      { day: today, status: 'present' },
    ] as const;
    expect(linesPerDay(sabaqs, attendance, today)).toBe(4); // 12 lines over 3 days
  });

  test('there is no pace for a student who has not attended', () => {
    expect(linesPerDay([], [], today)).toBeNull();
    expect(linesPerDay([], [{ day: today, status: 'absent' }], today)).toBeNull();
  });
});
