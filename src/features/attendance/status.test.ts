import { arrivalText, type AttendanceStatus, attendanceToSave, byComing, hereText, howToMark, isMarked, type Mark, markAfter, type Marks, marksIn, type RollRow, shownMark, withArrival } from './status';

const row = (id: string, status: RollRow['status'] = null, comes: RollRow['comes'] = 'now', starts_at = '08:00:00'): RollRow => ({ id, full_name: id, status, arrived_at: null, comes, starts_at, reported: null });
const as = (status: AttendanceStatus, arrived_at: string | null = null): Mark => ({ status, arrived_at });
const shownStatus = (one: RollRow, marks: Marks) => shownMark(one, marks)?.status ?? null;

/** What a student shows after each of so many taps. */
function tapped(one: RollRow, taps: number) {
  let marks: Marks = {};
  return Array.from({ length: taps }, () => {
    marks = { ...marks, [one.id]: markAfter(one, marks, null) };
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
    expect(isMarked(roll, { b: as('present') })).toBe(true);
    expect(isMarked(roll, { b: null })).toBe(false);
  });

  test('stays marked after a try that may have arrived', () => {
    expect(markAfter(roll[1], { b: as('excused') }, null)).toBeNull();
    expect(markAfter(roll[1], { b: as('excused') }, null, [{ b: as('present') }])).toEqual(as('present'));
  });

  test('is not saved as present, unless a teacher says so', () => {
    expect(attendanceToSave(roll, {})).toEqual({ assumedPresent: ['a'], assumedAway: [], marked: [] });
    expect(attendanceToSave(roll, { b: as('present'), c: null })).toEqual({ assumedPresent: ['a'], assumedAway: [], marked: [{ id: 'b', status: 'present' }] });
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
    expect(hereText(roll.map((one) => shownStatus(one, { b: as('late') })))).toBe('2 of 2 here');
  });
});

test('everyone starts as present, and a saved status is shown as it is', () => {
  expect(shownStatus(row('a'), {})).toBe('present');
  expect(shownStatus(row('a', 'absent'), {})).toBe('absent');
  expect(shownStatus(row('a', 'absent'), { a: as('late') })).toBe('late');
});

test('says how to mark, until something is saved', () => {
  expect(howToMark([row('a'), row('b')])).toMatch(/^Everyone starts as present/);
  expect(howToMark([row('a', 'late'), row('b')])).toBe('Tap a student to change what is saved.');
});

test('the first save keeps the untouched students apart from the marked ones', () => {
  expect(attendanceToSave([row('a'), row('b'), row('c')], { b: as('absent') })).toEqual({
    assumedPresent: ['a', 'c'],
    assumedAway: [],
    marked: [{ id: 'b', status: 'absent' }],
  });
});

test('a correction sends only what changed, so it cannot undo what someone else marked', () => {
  const roll = [row('a', 'present'), row('b', 'absent'), row('c', 'late'), row('d')];
  expect(attendanceToSave(roll, { b: as('late') })).toEqual({ assumedPresent: ['d'], assumedAway: [], marked: [{ id: 'b', status: 'late', arrived_at: null }] });
});

test('a full round of taps is the same as none', () => {
  const roll = [row('a', 'late'), row('b')];
  const marks = { a: as('late'), b: as('present') };
  expect(isMarked(roll, marks)).toBe(false);
  expect(attendanceToSave(roll, marks)).toEqual({ assumedPresent: ['b'], assumedAway: [], marked: [] });
  expect(isMarked(roll, { a: as('present') })).toBe(true);
});

test('an absence that may have arrived is taken back out loud', () => {
  const roll = [row('a'), row('b', 'present'), row('c')];
  const tried = [marksIn(attendanceToSave(roll, { a: as('absent'), b: as('absent') }))];
  const back = { a: as('present'), b: as('present') };
  expect(attendanceToSave(roll, back, tried)).toEqual({
    assumedPresent: ['c'],
    assumedAway: [],
    marked: [{ id: 'a', status: 'present' }, { id: 'b', status: 'present' }],
  });
  expect(isMarked(roll, back, tried)).toBe(true);
  // Once the list has loaded again and shows it, nothing is left to send.
  expect(attendanceToSave([row('a', 'absent')], { a: as('absent') }, tried)).toEqual({ assumedPresent: [], assumedAway: [], marked: [] });
});

test('a time that may have arrived is corrected out loud', () => {
  const late = { ...row('a', 'late'), arrived_at: '08:25:00' };
  const tried = [marksIn(attendanceToSave([late], { a: as('late', '09:00:00') }))];
  expect(attendanceToSave([late], { a: as('late', '08:25:00') }, tried).marked).toEqual([{ id: 'a', status: 'late', arrived_at: '08:25:00' }]);
});

test('late students are here, absent and excused ones are not', () => {
  expect(hereText(['present', 'late', 'absent', 'excused'])).toBe('2 of 4 here');
});

describe('when a late student arrived', () => {
  const late: RollRow = { ...row('a', 'late'), arrived_at: '08:25:00' };

  test('is the time of the tap, and only for late', () => {
    expect(markAfter(row('a'), {}, '09:10:00')).toEqual(as('late', '09:10:00'));
    expect(markAfter(row('a', 'present'), {}, null)).toEqual(as('late')); // an earlier day
    expect(markAfter(row('a'), { a: as('late', '09:10:00') }, '09:11:00')).toEqual(as('absent'));
  });

  test('stays as it was saved when someone taps all the way round', () => {
    let marks: Marks = {};
    for (let taps = 0; taps < 4; taps++) marks = { a: markAfter(late, marks, '12:00:00') };
    expect(marks).toEqual({ a: as('late', '08:25:00') });
    expect(isMarked([late], marks)).toBe(false);
  });

  test('can be changed or taken out, and only that is sent', () => {
    const roll = [late, row('b', 'present')];
    expect(attendanceToSave(roll, {})).toEqual({ assumedPresent: [], assumedAway: [], marked: [] });
    expect(attendanceToSave(roll, { a: as('late', '08:20:00') }).marked).toEqual([{ id: 'a', status: 'late', arrived_at: '08:20:00' }]);
    expect(attendanceToSave(roll, { a: as('late') }).marked).toEqual([{ id: 'a', status: 'late', arrived_at: null }]);
    expect(isMarked(roll, { a: as('late') })).toBe(true);
    expect(attendanceToSave(roll, { a: as('absent') }).marked).toEqual([{ id: 'a', status: 'absent' }]);
  });

  test('is told in the words of the school', () => {
    expect(arrivalText('08:25:00')).toBe('Arrived at 8:25 am');
    expect(withArrival('Late', '13:05:00')).toBe('Late, arrived at 1:05 pm');
    expect(withArrival('Present', null)).toBe('Present');
  });
});

describe('a student whose parents reported an absence', () => {
  const waits: RollRow = { ...row('a'), reported: { status: 'waiting', reason: 'Fever' } };
  const excused: RollRow = { ...row('b'), reported: { status: 'excused', reason: 'Travel' } };

  test('starts as absent, or as excused once an admin has said so, and is saved apart from what the teacher decided', () => {
    expect(shownMark(waits, {})?.status).toBe('absent');
    expect(shownMark(excused, {})?.status).toBe('excused');
    expect(isMarked([waits, excused], {})).toBe(false);
    expect(attendanceToSave([waits, excused, row('c')], {})).toEqual({
      assumedPresent: ['c'],
      assumedAway: [{ id: 'a', status: 'absent' }, { id: 'b', status: 'excused' }],
      marked: [],
    });
  });

  test('can come all the same', () => {
    const marks = { a: as('present') };
    expect(isMarked([waits], marks)).toBe(true);
    expect(attendanceToSave([waits], marks)).toEqual({ assumedPresent: [], assumedAway: [], marked: [{ id: 'a', status: 'present' }] });
  });

  test('stays what was saved, and nobody is assumed to be away who is not expected yet', () => {
    expect(shownMark({ ...waits, status: 'present' }, {})?.status).toBe('present');
    expect(shownMark({ ...waits, comes: 'later' }, {})).toBeNull();
  });

  test('is named in the line above the list', () => {
    expect(howToMark([waits, row('c')])).toContain('Everyone else starts as present.');
  });
});
