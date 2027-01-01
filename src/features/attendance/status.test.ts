import { attendanceToSave, byComing, hereText, howToMark, isMarked, type Marks, marksIn, type RollRow, shownStatus, statusAfter } from './status';

const row = (id: string, status: RollRow['status'] = null, comes: RollRow['comes'] = 'now', starts_at = '08:00:00'): RollRow => ({ id, full_name: id, status, comes, starts_at });

/** What a student shows after each of so many taps. */
function tapped(one: RollRow, taps: number) {
  let marks: Marks = {};
  return Array.from({ length: taps }, () => {
    marks = { ...marks, [one.id]: statusAfter(one, marks) };
    return shownStatus(one, marks);
  });
}

test('a tap goes from present to late, absent, excused and back', () => {
  expect(tapped(row('a'), 4)).toEqual(['late', 'absent', 'excused', 'present']);
  expect(tapped(row('a', 'absent', 'later'), 4)).toEqual(['excused', 'present', 'late', 'absent']); // came early, and was marked
});

describe('a student who is not expected yet, or not today', () => {
  const roll = [row('a'), row('b', null, 'later', '11:00:00'), row('c', null, 'not_today')];

  test('is not marked until someone taps, and can go back to that', () => {
    expect(tapped(roll[1], 6)).toEqual(['present', 'late', 'absent', 'excused', null, 'present']);
    expect(isMarked(roll, { b: 'present' })).toBe(true);
    expect(isMarked(roll, { b: null })).toBe(false);
  });

  test('stays marked after a try that may have arrived', () => {
    expect(statusAfter(roll[1], { b: 'excused' })).toBeNull();
    expect(statusAfter(roll[1], { b: 'excused' }, [{ b: 'present' }])).toBe('present');
  });

  test('is not saved as present, unless a teacher says so', () => {
    expect(attendanceToSave(roll, {})).toEqual({ assumedPresent: ['a'], marked: [] });
    expect(attendanceToSave(roll, { b: 'present', c: null })).toEqual({ assumedPresent: ['a'], marked: [{ id: 'b', status: 'present' }] });
  });

  test('stands apart by the time they start, until they are marked', () => {
    const more = [...roll, row('d', null, 'later', '09:30:00'), row('e', null, 'later', '11:00:00'), row('f', 'late', 'later'), row('g', 'absent', 'not_today')];
    const { expected, others } = byComing(more, ({ status }) => status !== null);
    expect(expected.map(({ id }) => id)).toEqual(['a', 'f', 'g']);
    expect(others.map(({ title, rows }) => [title, rows.map(({ id }) => id)])).toEqual([
      ['Coming at 9:30 am', ['d']],
      ['Coming at 11:00 am', ['b', 'e']],
      ['No class on this day', ['c']],
    ]);
  });

  test('is left out of how many are here', () => {
    expect(hereText(roll.map((one) => shownStatus(one, {})))).toBe('1 of 1 here');
    expect(hereText(roll.map((one) => shownStatus(one, { b: 'late' })))).toBe('2 of 2 here');
  });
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
