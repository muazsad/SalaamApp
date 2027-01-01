import { attendanceToSave, hereText, howToMark, isMarked, marksIn, type RollRow, shownStatus, statusAfter } from './status';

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

test('an absence that may have arrived is taken back out loud', () => {
  const roll = [row('a'), row('b', 'present'), row('c')];
  const tried = [marksIn(attendanceToSave(roll, { a: 'absent', b: 'absent' }))];
  const back = { a: 'present', b: 'present' } as const;
  expect(attendanceToSave(roll, back, tried)).toEqual({
    assumedPresent: ['c'],
    marked: [{ id: 'a', status: 'present' }, { id: 'b', status: 'present' }],
  });
  expect(isMarked(roll, back, tried)).toBe(true);
  // Once the list has loaded again and shows it, nothing is left to send.
  expect(attendanceToSave([row('a', 'absent')], { a: 'absent' }, tried)).toEqual({ assumedPresent: [], marked: [] });
});

test('late students are here, absent and excused ones are not', () => {
  expect(hereText(['present', 'late', 'absent', 'excused'])).toBe('2 of 4 here');
});
