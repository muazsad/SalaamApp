import { firstWeek, juzStates, linesText, weeklyLines } from './progress';

const TODAY = '2027-01-06'; // a Wednesday

test('sabaq lines for the last eight weeks, without the ones to repeat', () => {
  const weeks = weeklyLines(
    [
      { day: '2027-01-06', lines: 7, result: 'good' },
      { day: '2027-01-04', lines: 6, result: 'mistakes' },
      { day: '2027-01-05', lines: 9, result: 'fail' },
      { day: '2027-01-03', lines: 5, result: 'good' },
      { day: '2026-11-16', lines: 4, result: 'good' },
      { day: '2026-11-15', lines: 100, result: 'good' }, // the week before the first
    ],
    TODAY,
  );
  expect(weeks).toHaveLength(8);
  expect(weeks.map(({ lines }) => lines)).toEqual([13, 5, 0, 0, 0, 0, 0, 4]);
  expect([weeks[0].label, weeks[1].label]).toEqual(['This week', '28 Dec to 3 Jan']);
  expect(weeks.at(-1)?.monday).toBe(firstWeek(TODAY));
  expect([0, 1, 13].map(linesText)).toEqual(['None', '1 line', '13 lines']);
});

test('the 30 juz are finished, current or not yet', () => {
  const states = juzStates({ current_juz: 5, finished: [{ juz: 30, finished_on: '2026-01-10' }] });
  expect(states).toHaveLength(30);
  expect([states[4], states[5], states[29]].map(({ state }) => state)).toEqual(['current', 'not_yet', 'finished']);
  // Someone who has finished everything still has a current juz in the database.
  expect(juzStates({ current_juz: 30, finished: [{ juz: 30, finished_on: '2026-01-10' }] })[29].state).toBe('finished');
  expect(juzStates({ current_juz: null, finished: [] }).every(({ state }) => state === 'not_yet')).toBe(true);
});
