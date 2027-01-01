// School grades all the way: a teacher enters, corrects and deletes one with the app's own code, and a parent
// reads it with the app's own code. It needs the running local stack with the made-up school:
// `npm run grades:test`.
import { signOut } from '@/features/auth/api';
import * as api from '@/features/grades/api';
import { gradeOf, startDraft } from '@/features/grades/form';
import { NothingLeft, NotTaken } from '@/features/grades/problems';
import type { Numbers } from '@/features/grades/types';
import { numbersNow } from '@/features/grades/wording';
import { NotYourStudent } from '@/features/recitations/problems';
import { addDays, schoolToday } from '@/lib/dates';
import { newId } from '@/lib/newId';

import { asServer, insideOf, sent, signIn, startWatching, stopWatching, student } from './live';

const YUSUF = student(1);
const AISHA = student(2);
const MUSA = student(5);
const IDRIS = student(11);
const NOOR = student(20);
const MATH = '00000000-0000-4000-8000-000000000402';
const KAREEM = '00000000-0000-4000-8000-000000000002';
const today = schoolToday('America/New_York');

const load = async (id = YUSUF, courseId = MATH) => (await api.getCourses(id)).find((one) => one.id === courseId)!;
const save = (changes: Partial<Numbers>, id = YUSUF, saveId = newId()) => api.saveGrade({ studentId: id, courseId: MATH, changes }, saveId);

type Row = Numbers & { id: string; day: string; recorded_by: string };
const inDatabase = (id = YUSUF) => asServer<Row[]>(`/rest/v1/grades?student_id=eq.${id}&course_id=eq.${MATH}&select=id,day,grade,percent_complete,missing_work,recorded_by&order=day.desc`);

beforeAll(startWatching);
afterAll(stopWatching);
afterEach(async () => {
  await asServer(`/rest/v1/grades?day=eq.${today}`, 'DELETE'); // the made-up school has none today
});

test('a grade is entered, completed, corrected and deleted, and the parent reads each of them', async () => {
  await signIn('kareem@example.com');
  const before = await load();
  const [last] = before.grades;
  expect(before.grades).toHaveLength(12);
  expect(last.day < today).toBe(true);
  expect(startDraft(before, today)).toEqual({ grade: '', percent_complete: '', missing_work: '' });
  const rows = await inDatabase();

  const asParent = async () => {
    await signIn('parent01@example.com');
    const seen = await load();
    await signIn('kareem@example.com');
    return seen;
  };

  await save({ grade: 84.5 });
  expect(gradeOf(await load(), today)).toMatchObject({ grade: 84.5, percent_complete: null, missing_work: null });
  let seen = await asParent();
  // What was not entered today is still known from the time before.
  expect(numbersNow(seen)).toEqual({ ...numbersNow(before), grade: 84.5 });
  expect(seen.known.grade).toEqual([{ day: today, value: 84.5 }, { day: last.day, value: last.grade }]);

  await save({ percent_complete: 52, missing_work: 12 });
  await save({ grade: 86, missing_work: null }); // 12 was a mistake
  seen = await asParent();
  expect(gradeOf(seen, today)).toMatchObject({ grade: 86, percent_complete: 52, missing_work: null });
  expect((await inDatabase())[0]).toMatchObject({ day: today, recorded_by: KAREEM });
  await expect(save({ grade: null, percent_complete: null })).rejects.toBeInstanceOf(NothingLeft);

  await api.deleteGrade(YUSUF, gradeOf(seen, today)!.id);
  await api.deleteGrade(YUSUF, gradeOf(seen, today)!.id); // a second time does nothing
  expect(await asParent()).toEqual(before);
  await expect(api.deleteGrade(YUSUF, last.id)).rejects.toMatchObject({ code: '22023' }); // an earlier day
  expect(await inDatabase()).toEqual(rows);
});

test('the school classes of each student, in order of name, also without a grade', async () => {
  await signIn('admin@example.com');
  expect((await api.getCourses(YUSUF)).map(({ name }) => name)).toEqual(['English', 'Math', 'Science']);
  expect((await api.getCourses(AISHA)).map(({ name, grades, known }) => [name, grades, known.grade])).toEqual([
    ['English', [], []], ['Math', [], []], ['Science', [], []], ['Social Studies', [], []],
  ]);
  expect(await api.getCourses(NOOR)).toEqual([]);
});

test('a student with years of grades is sent the newest ones, and still knows a number from long ago', async () => {
  const old = Array.from({ length: 300 }, (_, n) => ({ student_id: AISHA, course_id: MATH, day: addDays(today, -n - 1), grade: 60 + (n % 40), percent_complete: null, missing_work: null }));
  await asServer('/rest/v1/grades', 'POST', [...old, { ...old[0], day: addDays(today, -400), grade: 50, percent_complete: 7, missing_work: 3 }]);
  try {
    await signIn('kareem@example.com');
    const math = await load(AISHA);
    expect(math.grades.map(({ day }) => day)).toEqual(old.slice(0, 60).map(({ day }) => day));
    expect(numbersNow(math)).toEqual({ grade: 60, percent_complete: 7, missing_work: 3 });
  } finally {
    await asServer(`/rest/v1/grades?student_id=eq.${AISHA}`, 'DELETE');
  }
});

describe('a connection that drops', () => {
  const real = () => globalThis.fetch;
  test('before the grade arrives: it fails, nothing is saved, and Retry saves it', async () => {
    await signIn('kareem@example.com');
    const fetchNow = real();
    const saveId = newId();
    globalThis.fetch = async () => Promise.reject(new TypeError('Network request failed'));
    await expect(save({ grade: 80 }, YUSUF, saveId)).rejects.toBeTruthy();
    globalThis.fetch = fetchNow;
    expect((await inDatabase())[0].day < today).toBe(true);
    await save({ grade: 80 }, YUSUF, saveId);
    expect((await inDatabase())[0]).toMatchObject({ day: today, grade: 80 });
  });

  test('after it arrived: sending it again never touches what someone else did meanwhile', async () => {
    await signIn('kareem@example.com');
    const fetchNow = real();
    const saveId = newId();
    globalThis.fetch = (async (address: string, options?: RequestInit) => {
      await fetchNow(address, options);
      throw new TypeError('Network request failed');
    }) as typeof fetch;
    await expect(save({ grade: 80 }, YUSUF, saveId)).rejects.toBeTruthy();
    globalThis.fetch = fetchNow;
    expect((await inDatabase())[0]).toMatchObject({ day: today, grade: 80 });

    await signIn('admin@example.com');
    await save({ grade: 90 });
    await signIn('kareem@example.com');
    await save({ grade: 80 }, YUSUF, saveId);
    const [{ id, grade }] = await inDatabase();
    expect(grade).toBe(90);
    await api.deleteGrade(YUSUF, id);
    await save({ grade: 80 }, YUSUF, saveId);
    expect((await inDatabase())[0].day < today).toBe(true);
  });
});

test('two people who save at the same moment both succeed, and lose nothing', async () => {
  await signIn('kareem@example.com');
  for (let n = 0; n < 10; n++) {
    await Promise.all([save({ grade: 70 + n }), save({ percent_complete: 40 + n }), save({ missing_work: n })]);
    const rows = await inDatabase();
    expect(rows.filter(({ day }) => day === today)).toEqual([expect.objectContaining({ grade: 70 + n, percent_complete: 40 + n, missing_work: n })]);
    if (n % 2 === 0) await api.deleteGrade(YUSUF, rows[0].id); // so that the first save of a day is among them
  }
});

test('a student who was taken out of a school class gets no grade there, and keeps the old ones', async () => {
  const link = { student_id: YUSUF, course_id: MATH };
  await asServer(`/rest/v1/course_students?student_id=eq.${YUSUF}&course_id=eq.${MATH}`, 'DELETE');
  try {
    await signIn('kareem@example.com');
    await expect(save({ grade: 80 })).rejects.toBeInstanceOf(NotTaken);
    expect(await load()).toBeUndefined();
    expect(await inDatabase()).toHaveLength(12);
  } finally {
    await asServer('/rest/v1/course_students', 'POST', link);
  }
  expect((await load()).grades).toHaveLength(12);
});

test.each([
  ['a parent, for their own child', 'parent01@example.com', YUSUF],
  ['a parent, for another child', 'parent03@example.com', YUSUF],
  ['a teacher, for their own child in another class', 'kareem@example.com', IDRIS],
  ['a teacher, for another class', 'maryam@example.com', YUSUF],
  ['nobody, signed out', null, YUSUF],
])('%s cannot change a grade', async (_who, email, id) => {
  const before = await inDatabase(id);
  await asServer('/rest/v1/grades', 'POST', { student_id: id, course_id: MATH, day: today, grade: 77 });
  const [{ id: gradeId }] = await inDatabase(id);
  if (email === null) await signOut();
  else await signIn(email);
  await expect(save({ grade: 100 }, id)).rejects.toBeInstanceOf(NotYourStudent);
  await expect(api.deleteGrade(id, gradeId)).rejects.toBeInstanceOf(NotYourStudent);
  expect((await inDatabase(id)).map(({ grade }) => grade)).toEqual([77, ...before.map(({ grade }) => grade)]);
});

test('parents are sent the grades of their own children only, and teachers those of their own class', async () => {
  await signIn('parent01@example.com');
  expect(await api.getCourses(MUSA)).toEqual([]);
  expect(await api.getCourses(IDRIS)).toEqual([]);
  expect(await api.getCourses(student(12))).toHaveLength(4);
  await signIn('maryam@example.com');
  expect(await api.getCourses(YUSUF)).toEqual([]);
  await signIn('kareem@example.com');
  expect(await api.getCourses(IDRIS)).toHaveLength(3); // as a parent: the staff screens never ask for him
  // Nothing says who is under 70: Musa's grade in math is one like any other.
  const math = await load(MUSA);
  expect(numbersNow(math).grade).toBeLessThan(70);
  for (const { body } of sent) expect(JSON.stringify([...insideOf(body)])).not.toMatch(/low|alert|limit/i);
});

test('only an admin is told who is under 70, and a better grade ends it', async () => {
  const LAYLA = student(16);
  await signIn('admin@example.com');
  const before = await api.getLowGrades();
  expect(new Set(before.map(({ student_id }) => student_id))).toEqual(new Set([LAYLA, MUSA, student(10)]));
  expect(before.filter(({ student_id }) => student_id === LAYLA).map(({ course }) => course)).toEqual(['English', 'Social Studies']);
  expect(before.every(({ grade }) => grade < 70)).toBe(true);
  await save({ grade: 70 }, MUSA);
  expect((await api.getLowGrades()).some(({ student_id }) => student_id === MUSA)).toBe(false);
  await api.deleteGrade(MUSA, gradeOf(await load(MUSA), today)!.id);
  expect(await api.getLowGrades()).toEqual(before);

  for (const email of ['kareem@example.com', 'parent01@example.com']) {
    await signIn(email);
    await expect(api.getLowGrades()).rejects.toMatchObject({ code: '42501' });
  }
});
