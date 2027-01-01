import { clockText, LAST_QUARTER, quartersOf, timeOf } from './times';

test('a time moves by a quarter of an hour', () => {
  expect(quartersOf('17:00:00')).toBe(68);
  expect(timeOf(69)).toBe('17:15:00');
  expect([timeOf(0), timeOf(LAST_QUARTER)]).toEqual(['00:00:00', '23:45:00']);
  expect(timeOf(quartersOf('17:10:00'))).toBe('17:10:00'); // one that was set some other way
  expect(timeOf(quartersOf('17:10:00') + 1)).toBe('17:25:00');
  expect(['00:00:00', '09:05:00', '12:30:00', '17:00:00', '23:45:00'].map(clockText)).toEqual(['12:00 am', '9:05 am', '12:30 pm', '5:00 pm', '11:45 pm']);
});
