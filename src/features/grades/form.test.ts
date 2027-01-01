import { changesOf, follow, lastBefore, missing, nextCourse, readBox, startDraft, type Draft } from './form';
import type { Course, Grade } from './types';

const TODAY = '2026-12-30';
const grade = (day: string, numbers: Partial<Grade>): Grade => ({ id: day, day, grade: null, percent_complete: null, missing_work: null, ...numbers });
const course = (id: string, grades: Grade[] = []): Course => {
  const known = (box: 'grade' | 'percent_complete' | 'missing_work') => grades.flatMap((one) => (one[box] === null ? [] : [{ day: one.day, value: one[box] }])).slice(0, 2);
  return { id, name: id, grades, known: { grade: known('grade'), percent_complete: known('percent_complete'), missing_work: known('missing_work') } };
};
const draft = (grade = '', percent_complete = '', missing_work = ''): Draft => ({ grade, percent_complete, missing_work });

test.each([
  ['grade', '85', 85],
  ['grade', ' 85.5 ', 85.5],
  ['grade', '85,5', 85.5],
  ['grade', '87.46', 87.5],
  ['grade', '69.96', 70],
  ['grade', '.5', 0.5],
  ['grade', '0', 0],
  ['grade', '100', 100],
  ['grade', '', null],
  ['grade', '100.01', undefined],
  ['grade', '850', undefined],
  ['grade', '-5', undefined],
  ['grade', '8 5', undefined],
  ['grade', '.', undefined],
  ['grade', '1e1', undefined],
  ['grade', 'A', undefined],
  ['percent_complete', '40', 40],
  ['percent_complete', '40.5', undefined],
  ['percent_complete', '101', undefined],
  ['missing_work', '0', 0],
  ['missing_work', '999', 999],
  ['missing_work', '1000', undefined],
] as const)('%s "%s" is read as %s', (box, text, value) => {
  expect(readBox(box, text)).toBe(value);
});

test('the boxes are empty until something is entered today, and the last numbers stand under them', () => {
  const math = course('math', [grade('2026-12-29', { percent_complete: 40 }), grade('2026-12-22', { grade: 78, percent_complete: 36, missing_work: 0 })]);
  expect(startDraft(math, TODAY)).toEqual(draft());
  expect([lastBefore(math, 'grade', TODAY), lastBefore(math, 'percent_complete', TODAY), lastBefore(math, 'missing_work', TODAY)]).toEqual([78, 40, 0]);
});

test('today\'s grade is shown to correct, next to the last one before it', () => {
  const math = course('math', [grade(TODAY, { grade: 84.5, missing_work: 0 }), grade('2026-12-22', { grade: 78 })]);
  expect(startDraft(math, TODAY)).toEqual(draft('84.5', '', '0'));
  expect(lastBefore(math, 'grade', TODAY)).toBe(78);
  expect(lastBefore(math, 'missing_work', TODAY)).toBeNull();
});

test('only the boxes that were changed are sent, and an emptied one is null', () => {
  expect(changesOf(draft(), draft('85'))).toEqual({ grade: 85 });
  expect(changesOf(draft('85', '40', '12'), draft('85', '40', ''))).toEqual({ missing_work: null });
  expect(changesOf(draft('85', '40'), draft('86', '40', '0'))).toEqual({ grade: 86, missing_work: 0 });
  expect(changesOf(draft('85'), draft('85.0'))).toEqual({}); // the same number
  expect(changesOf(draft('85'), draft(' 85 '))).toEqual({});
});

test('what someone else saves shows in the boxes that were not touched, and never in one that was', () => {
  expect(follow(draft(), draft(), draft('85', '40'))).toEqual(draft('85', '40'));
  expect(follow(draft(), draft('', '45'), draft('85', '40'))).toEqual(draft('85', '45'));
  expect(follow(draft('85', '40'), draft('', '40'), draft('90', '41'))).toEqual(draft('', '41')); // emptied here
  expect(follow(draft('85'), draft('85', '4'), draft())).toEqual(draft('', '4')); // deleted there
});

test('Save says what is missing', () => {
  expect(missing(draft(), false)).toBe('Enter a grade');
  expect(missing(draft('', '40'), false)).toBeNull();
  expect(missing(draft(), true)).toBe('Enter a number, or delete this grade');
  expect(missing(draft('850'), false)).toBe('Grade: 0 to 100');
  expect(missing(draft('85', '40.5'), false)).toBe('% complete: 0 to 100, a whole number');
  expect(missing(draft('85', '', '1000'), false)).toBe('Missing work: 0 to 999, a whole number');
});

test('Save goes on to the next school class without a grade today, and round to the ones before', () => {
  const done = (id: string) => course(id, [grade(TODAY, { grade: 80 })]);
  const english = course('english');
  const math = course('math', [grade('2026-12-29', { grade: 70 })]);
  const science = course('science');
  expect(nextCourse([english, math, science], 'english', TODAY)).toBe(math);
  expect(nextCourse([english, done('math'), science], 'english', TODAY)).toBe(science);
  expect(nextCourse([english, math, science], 'science', TODAY)).toBe(english);
  expect(nextCourse([done('english'), math, done('science')], 'math', TODAY)).toBeNull(); // also before the new one is loaded
  expect(nextCourse([math], 'math', TODAY)).toBeNull();
});
