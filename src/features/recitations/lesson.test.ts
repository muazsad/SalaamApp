import { afterSave, awayText, classList, hereText, matches, partName, partsLeft, partsOf, partToOpen, rowLabel } from './lesson';
import type { Part, Recitation, Student } from './types';

const SABAQ: Part = { kind: 'sabaq', slot: 1 };
const PARA: Part = { kind: 'sabaq_para', slot: 1 };
const DHOR: Part = { kind: 'dhor', slot: 1 };
const DHOR_2: Part = { kind: 'dhor', slot: 2 };

const record = (part: Part, result: Recitation['result'] = 'good'): Recitation => ({
  ...part,
  id: `${part.kind} ${part.slot}`,
  day: '2026-12-30',
  lines: null,
  result,
  note: null,
  mistakes: null,
});
const student = (id: string, change: Partial<Student> = {}): Student => ({
  id,
  full_name: `${id} Example`,
  lines_per_page: 15,
  current_juz: 3,
  surah_order: 'forward',
  finished_juz: [1, 2],
  attendance: 'present',
  alert: null,
  recitations: [],
  next: [],
  heard: [],
  last_para: null,
  comes: 'now', starts_at: '08:00:00', reported: false,
  ...change,
});
const all = [record(SABAQ), record(PARA), record(DHOR)];

describe('the parts of a lesson', () => {
  test('sabaq, para and dhor', () => expect(partsOf(student('A'))).toEqual([SABAQ, PARA, DHOR]));

  test('no dhor without a finished juz', () => expect(partsOf(student('A', { finished_juz: [] }))).toEqual([SABAQ, PARA]));

  test('a second dhor only when one is set as next, or was recorded', () => {
    expect(partsOf(student('A', { next: [{ kind: 'dhor', slot: 2, juz: 1, quarters: [1] }] }))).toEqual([SABAQ, PARA, DHOR, DHOR_2]);
    expect(partsOf(student('A', { recitations: [record(DHOR_2)] }))).toEqual([SABAQ, PARA, DHOR, DHOR_2]);
  });

  test('a dhor that was recorded or set as next shows, also without a finished juz', () => {
    expect(partsOf(student('A', { finished_juz: [], recitations: [record(DHOR)] }))).toEqual([SABAQ, PARA, DHOR]);
    expect(partsOf(student('A', { finished_juz: [], next: [{ kind: 'dhor', slot: 2, juz: 1, quarters: [1] }] }))).toEqual([SABAQ, PARA, DHOR, DHOR_2]);
  });

  test('a juz test is not a part of the lesson', () => {
    const tested = student('A', { recitations: [...all, record({ kind: 'juz_test', slot: 1 })] });
    expect(partsOf(tested)).toEqual([SABAQ, PARA, DHOR]);
    expect(partsLeft(tested)).toEqual([]);
  });

  test('dhor has a number only when there are two', () => {
    expect(partName(DHOR, [SABAQ, PARA, DHOR])).toBe('Dhor');
    expect(partName(DHOR, [DHOR, DHOR_2])).toBe('Dhor 1');
    expect(partName(DHOR_2, [DHOR, DHOR_2])).toBe('Dhor 2');
  });

  test('a row opens at the first part not recorded, or at the first when all are', () => {
    expect(partToOpen(student('A', { recitations: [record(SABAQ)] }))).toEqual(PARA);
    expect(partToOpen(student('A', { recitations: all }))).toEqual(SABAQ);
  });
});

describe('the class list', () => {
  const list = [
    student('Done', { recitations: all }),
    student('Absent', { attendance: 'absent' }),
    student('Half', { recitations: [record(SABAQ)] }),
    student('Late', { attendance: 'late' }),
    student('Excused', { attendance: 'excused' }),
  ];
  const isNew = { lines_per_page: null, current_juz: null, finished_juz: [] };

  test('unfinished students first, then finished, then those who are away', () => {
    const { toDo, notSetUp, finished, away } = classList(list);
    expect([toDo, notSetUp, finished, away].map((group) => group.map(({ id }) => id))).toEqual([['Half', 'Late'], [], ['Done'], ['Absent', 'Excused']]);
  });

  test('a new student has to be set up first, and stands apart until then', () => {
    const { toDo, notSetUp, away } = classList([student('New', isNew), student('Half'), student('New and absent', { ...isNew, attendance: 'absent' })]);
    expect([toDo, notSetUp, away].map((group) => group.map(({ id }) => id))).toEqual([['Half'], ['New'], ['New and absent']]);
  });

  test('Save never goes on to a new student, or to one who is away', () => {
    const students = [student('Last', { recitations: [record(SABAQ), record(PARA)] }), student('New', isNew), student('Absent', { attendance: 'absent' })];
    expect(afterSave(students, 'Last', partsOf(students[0]), DHOR)).toBeNull();
    expect(afterSave([...students, student('Next')], 'Last', partsOf(students[0]), DHOR)).toEqual({ studentId: 'Next', part: SABAQ });
  });

  test('counts who is here once attendance is taken for everyone', () => {
    expect(hereText(list)).toBe('3 of 5 here');
    expect(hereText([...list, student('New', { attendance: null })])).toBeNull();
  });

  describe('with students who come at other times', () => {
    const later = student('Later', { attendance: null, comes: 'later', starts_at: '11:00:00' });
    const notToday = student('Not today', { attendance: null, comes: 'not_today', recitations: [] });
    const early = student('Early', { comes: 'later', starts_at: '11:00:00' }); // here already

    test('they stand apart, and the count does not wait for them', () => {
      const { toDo, others } = classList([student('Half'), later, notToday, early]);
      expect(toDo.map(({ id }) => id)).toEqual(['Half', 'Early']);
      expect(others.map(({ title, rows }) => [title, rows.map(({ id }) => id)])).toEqual([
        ['Coming at 11:00 am', ['Later']],
        ['No class on this day', ['Not today']],
      ]);
      expect(hereText([student('Half'), later, notToday, early])).toBe('2 of 2 here');
      expect(hereText([later, notToday])).toBeNull();
      expect(hereText([student('Half'), { ...later, comes: 'now' }])).toBeNull(); // half an hour before they start
    });

    test('Save does not go on to them, unless they are here', () => {
      const students = [student('Last', { recitations: all }), later, notToday];
      expect(afterSave(students, 'Last', partsOf(students[0]), DHOR)).toBeNull();
      expect(afterSave([...students, early], 'Last', partsOf(students[0]), DHOR)).toEqual({ studentId: 'Early', part: SABAQ });
    });
  });

  test('a student reported absent stands apart until attendance is taken, and Save does not go on to them', () => {
    const last = student('Last', { recitations: all });
    const reported = student('Reported', { attendance: null, reported: true });
    const came = { ...reported, attendance: 'present' as const };
    expect(classList([last, reported]).others).toEqual([{ title: 'Reported absent', rows: [reported] }]);
    expect(classList([last, reported]).toDo).toEqual([]);
    expect(hereText([last, reported])).toBeNull(); // attendance is still to be taken
    expect(afterSave([last, reported], 'Last', partsOf(last), DHOR)).toBeNull();
    expect(classList([last, came]).toDo).toEqual([came]);
    expect(afterSave([last, came], 'Last', partsOf(last), DHOR)).toEqual({ studentId: 'Reported', part: SABAQ });
  });

  test('lessons can be recorded before attendance is taken', () => {
    expect(classList([student('New', { attendance: null })]).toDo).toHaveLength(1);
  });

  test.each([
    [{ state: 'waiting', at: '9:05' }, 'Absent. Parents will be told at 9:05'],
    [{ state: 'told' }, 'Absent. Parents told'],
    [{ state: 'not_reached' }, 'Absent. Not reached, please call'],
    [{ state: 'nobody' }, 'Absent. No parent to alert'],
    [{ state: 'reported' }, 'Absent. Reported by a parent'],
    [null, 'Absent'],
  ] as const)('an absent row says how the alert went: %j', (alert, text) => {
    expect(awayText(student('A', { attendance: 'absent', alert }))).toBe(text);
  });

  test('an excused row says only that', () => expect(awayText(student('A', { attendance: 'excused' }))).toBe('Excused'));

  test('every mark is said in words', () => {
    const marks = student('Yusuf', { finished_juz: [], recitations: [record(PARA, 'mistakes')] });
    expect(rowLabel(marks)).toBe('Yusuf Example, sabaq, not recorded, para, mistakes, dhor, no finished juz yet');
  });

  test('search finds any part of a name, in any order', () => {
    expect(matches('Yusuf Ahmed', 'ahm yu')).toBe(true);
    expect(matches('Yusuf Ahmed', '')).toBe(true);
    expect(matches('Yusuf Ahmed', 'bilal')).toBe(false);
  });
});

describe('where Save goes', () => {
  const parts = [SABAQ, PARA, DHOR];
  const fresh = [student('A'), student('B', { attendance: 'absent' }), student('C'), student('D', { recitations: all })];

  test("the student's next part", () => {
    expect(afterSave(fresh, 'A', parts, SABAQ)).toEqual({ studentId: 'A', part: PARA });
  });

  test('past parts that are already recorded', () => {
    expect(afterSave([student('A', { recitations: [record(PARA)] })], 'A', parts, SABAQ)).toEqual({ studentId: 'A', part: DHOR });
  });

  test('after the last part, the next student who is here and still needs a lesson', () => {
    expect(afterSave(fresh, 'A', parts, DHOR)).toEqual({ studentId: 'C', part: SABAQ });
  });

  test('starts again from the top after the last student', () => {
    expect(afterSave(fresh, 'C', parts, DHOR)).toEqual({ studentId: 'A', part: SABAQ });
  });

  test('a second dhor that was just added comes before the next student', () => {
    expect(afterSave(fresh, 'A', [...parts, DHOR_2], DHOR)).toEqual({ studentId: 'A', part: DHOR_2 });
  });

  test('back to the list when nobody else needs a lesson, even if a part was skipped', () => {
    expect(afterSave([student('A'), student('D', { recitations: all })], 'A', parts, DHOR)).toBeNull();
  });
});
