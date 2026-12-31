import { attendanceState, attendanceToSave, hereText, howToMark, isMarked, type RollRow, shownStatus, statusAfter } from './status';

const row = (id: string, status: RollRow['status'] = null): RollRow => ({ id, full_name: id, status });

test('a tap goes from present to late, absent, excused and back', () => {
  const seen = [statusAfter('present')];
  while (seen.length < 4) seen.push(statusAfter(seen.at(-1)!));
  expect(seen).toEqual(['late', 'absent', 'excused', 'present']);
});

test('everyone starts as present, and a saved status is shown as it is', () => {
  expect(shownStatus(row('a'), {})).toBe('present');
  expect(shownStatus(row('a', 'absent'), {})).toBe('absent');
  expect(shownStatus(row('a', 'absent'), { a: 'late' })).toBe('late');
});

test('says how to mark, until something is saved', () => {
  expect(howToMark([row('a'), row('b')])).toMatch(/^Everyone starts as present/);
  expect(howToMark([row('a', 'late'), row('b')])).toBe('Tap a student to change what is saved.');
});

test('the first save keeps the untouched students apart from the marked ones', () => {
  expect(attendanceToSave([row('a'), row('b'), row('c')], { b: 'absent' })).toEqual({
    assumedPresent: ['a', 'c'],
    marked: [{ id: 'b', status: 'absent' }],
  });
});

test('a correction sends only what changed, so it cannot undo what someone else marked', () => {
  const roll = [row('a', 'present'), row('b', 'absent'), row('c', 'late'), row('d')];
  expect(attendanceToSave(roll, { b: 'late' })).toEqual({ assumedPresent: ['d'], marked: [{ id: 'b', status: 'late' }] });
});

test('a full round of taps is the same as none', () => {
  const roll = [row('a', 'late'), row('b')];
  const marks = { a: 'late', b: 'present' } as const;
  expect(isMarked(roll, marks)).toBe(false);
  expect(attendanceToSave(roll, marks)).toEqual({ assumedPresent: ['b'], marked: [] });
  expect(isMarked(roll, { a: 'present' })).toBe(true);
});

test('late students are here, absent and excused ones are not', () => {
  expect(hereText(['present', 'late', 'absent', 'excused'])).toBe('2 of 4 here');
});

test('attendance is taken once everyone has a status', () => {
  expect(attendanceState([null, null])).toEqual({ taken: false, text: 'attendance not taken yet' });
  expect(attendanceState(['present', null])).toEqual({ taken: false, text: 'attendance taken for 1 of 2' });
  expect(attendanceState(['present', 'absent'])).toEqual({ taken: true, text: '1 of 2 here' });
});
