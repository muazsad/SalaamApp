// What the server really sends a teacher's phone for Students and Attendance, and what it lets each
// person save. It needs the running local stack with the made-up school: `npm run staff:test`.
import * as absences from '@/features/absences/api';
import { AlreadyDecided, NotAllowed, TakenBack } from '@/features/absences/problems';
import * as attendance from '@/features/attendance/api';
import { getMe, signOut } from '@/features/auth/api';
import { getLastHeard } from '@/features/children/api';
import { mondayOf, sundayOf } from '@/features/children/days';
import * as lessons from '@/features/recitations/api';
import { paceStarts } from '@/features/recitations/pace';
import * as students from '@/features/students/api';
import { NotYourStudent } from '@/features/recitations/problems';
import type { SetupToSave } from '@/features/students/setup';
import { getToday } from '@/features/summary/api';
import { getWarnings } from '@/features/warnings/api';
import type { Setup } from '@/features/students/types';
import { now } from '@/lib/clock';
import { addDays, schoolToday, weekday } from '@/lib/dates';
import { newId } from '@/lib/newId';

import { asServer, COUNT, expectNoOtherStudent, inClass1, inClass2, insideOf, sent, signIn, startWatching, stopWatching, student } from './live';

const CLASS_1 = '00000000-0000-4000-8000-000000000201';
const CLASS_2 = '00000000-0000-4000-8000-000000000202';
const KAREEM = '00000000-0000-4000-8000-000000000002';
const YUSUF = student(1);
const AISHA = student(2);
const IBRAHIM = student(3);
const DAWUD = student(7);
const IDRIS = student(11);
const HAROON = student(13); // no new sabaq for 8 school days
const NEW_YORK = 'America/New_York';
const today = schoolToday(NEW_YORK);
const LAST_WEEK = addDays(today, -7);
const NEW_SETUP: Setup = { lines_per_page: 16, print_name: 'Made-up print', current_juz: 3, surah_order: 'backward' };
const SETUP: SetupToSave = {
  setup: NEW_SETUP,
  changes: NEW_SETUP,
  finished: [30, 1],
  notFinished: [],
};

/** Everything Students and Attendance can ask for. */
async function openEverything() {
  const { classes } = await students.getSchool();
  const list = await students.getStudents(classes.map(({ id }) => id), today, NEW_YORK);
  await Promise.all([
    ...classes.flatMap(({ id }) => [attendance.getRoll(id, today), attendance.getRoll(id, LAST_WEEK)]),
    ...list.flatMap(({ id }) => [
      students.getDetails(id, paceStarts(today)),
      ...[0, 1, 2, 3].map((n) => addDays(mondayOf(today), -7 * n)).map((monday) => students.getWeek(id, monday, sundayOf(monday))),
      getLastHeard(id, 30),
    ]),
  ]);
  return { classes: classes.map(({ name }) => name), list: list.map(({ id }) => id) };
}

type Row = { student_id: string; status: string; marked_by: string | null };
const attendanceOn = async (day: string) =>
  new Map((await asServer<Row[]>(`/rest/v1/attendance?day=eq.${day}&select=student_id,status,marked_by`)).map((row) => [row.student_id, row]));
const alertsFor = (id: string) =>
  asServer<{ kind: string }[]>(`/rest/v1/messages?student_id=eq.${id}&select=kind`).then((rows) => rows.map(({ kind }) => kind).sort());

beforeAll(startWatching);
afterAll(stopWatching);
afterEach(async () => {
  // Back to the made-up school: no attendance today, and Aisha is a new student.
  await asServer(`/rest/v1/attendance?day=eq.${today}`, 'DELETE');
  await asServer(`/rest/v1/attendance?day=eq.${LAST_WEEK}&student_id=eq.${AISHA}`, 'DELETE');
  await asServer('/rest/v1/messages?id=gte.0', 'DELETE');
  await asServer(`/rest/v1/absence_reports?student_id=eq.${DAWUD}`, 'DELETE');
  await asServer(`/rest/v1/finished_juz?student_id=eq.${AISHA}`, 'DELETE');
  await asServer(`/rest/v1/student_setup?student_id=eq.${AISHA}`, 'DELETE');
});

test('a teacher is sent only their own class, with its mistake counts', async () => {
  await signIn('maryam@example.com');
  const { classes, list } = await openEverything();
  expect(classes).toEqual(['Class 2']);
  expect([...list].sort()).toEqual(inClass2);
  await expectNoOtherStudent(inClass2);
  expect(sent.some(({ body }) => [...insideOf(body)].includes(COUNT))).toBe(true);
});

test('a teacher with a child in another class is not sent that child here', async () => {
  await signIn('kareem@example.com');
  const { classes, list } = await openEverything();
  expect(classes).toEqual(['Class 1']);
  expect([...list].sort()).toEqual(inClass1);
  await expectNoOtherStudent(inClass1);
  // Asking for the child anyway gives what a parent sees: no counts.
  const week = await students.getWeek(IDRIS, addDays(today, -28), today);
  expect(week.lessons.length).toBeGreaterThan(5);
  expect(week.lessons.filter(({ mistakes }) => mistakes !== null)).toEqual([]);
});

test('an admin is sent every class', async () => {
  await signIn('admin@example.com');
  const { classes, list } = await openEverything();
  expect(classes).toEqual(['Class 1', 'Class 2']);
  expect(list).toHaveLength(25);
});

test('a teacher made inactive is sent no class and no student', async () => {
  await signIn('maryam@example.com');
  await asServer('/rest/v1/staff?display_name=eq.Ustadha Maryam', 'PATCH', { is_active: false });
  try {
    await expect(students.getStudents([CLASS_1, CLASS_2], today, NEW_YORK)).rejects.toMatchObject({ code: 'PT401' }); // signed out
    await signIn('maryam@example.com');
    expect(await students.getStudents([CLASS_1, CLASS_2], today, NEW_YORK)).toEqual([]);
    expect(await attendance.getRoll(CLASS_2, today)).toEqual([]);
    await expect(attendance.saveAttendance(today, { assumedPresent: [IDRIS], assumedAway: [], marked: [] })).rejects.toMatchObject({ code: '42501' });
  } finally {
    await asServer('/rest/v1/staff?display_name=eq.Ustadha Maryam', 'PATCH', { is_active: true });
  }
});

test.each([
  ['a parent, for their own child', 'parent01@example.com', YUSUF],
  ['a parent, for another child', 'parent01@example.com', IBRAHIM],
  ['a teacher, for their own child in another class', 'kareem@example.com', IDRIS],
  ['a teacher, for another class', 'maryam@example.com', YUSUF],
])('%s cannot save attendance or a set-up', async (_who, email, id) => {
  const look = async () => [
    await asServer(`/rest/v1/attendance?student_id=eq.${id}&order=day`),
    await asServer(`/rest/v1/finished_juz?student_id=eq.${id}&order=juz`),
    await asServer(`/rest/v1/student_setup?student_id=eq.${id}`),
    await alertsFor(id),
  ];
  const before = await look();
  await signIn(email);
  const refused = { code: '42501' };
  await expect(attendance.saveAttendance(today, { assumedPresent: [id], assumedAway: [], marked: [] })).rejects.toMatchObject(refused);
  await expect(attendance.saveAttendance(today, { assumedPresent: [], assumedAway: [], marked: [{ id, status: 'absent' }] })).rejects.toMatchObject(refused);
  await expect(students.saveSetup(id, today, SETUP)).rejects.toMatchObject(refused);
  await expect(students.saveSetup(id, today, { ...SETUP, finished: [], notFinished: [1, 2, 30] })).rejects.toMatchObject(refused);
  for (const changes of [{ current_juz: 9 }, {}]) {
    await expect(students.saveSetup(id, today, { setup: null, changes, finished: [], notFinished: [1, 2, 30] })).rejects.toBeInstanceOf(NotYourStudent);
  }
  expect(await look()).toEqual(before);
});

test('a parent who asks the staff screens for data gets no class and only their own child', async () => {
  await signIn('parent02@example.com');
  await expect(students.getSchool()).rejects.toMatchObject({ code: 'PGRST116' }); // not one of the staff
  expect(await attendance.getRoll(CLASS_2, today)).toEqual([]);
  expect((await students.getStudents([CLASS_1, CLASS_2], today, NEW_YORK)).map(({ id }) => id)).toEqual([YUSUF]);
  expect((await students.getDetails(YUSUF, LAST_WEEK)).tests.map(({ mistakes }) => mistakes)).toEqual([null, null]);
  for (const { body } of sent) expect([...insideOf(body)]).not.toContain(COUNT);
});

test('signed out, nothing is sent and nothing is saved', async () => {
  await signOut();
  await expect(students.getSchool()).rejects.toThrow('Nobody is signed in.');
  await expect(students.getStudents([CLASS_1], today, NEW_YORK)).rejects.toMatchObject({ code: '42501' });
  await expect(attendance.saveAttendance(today, { assumedPresent: [YUSUF], assumedAway: [], marked: [] })).rejects.toMatchObject({ code: '42501' });
});

test('attendance is saved, corrected, and says who marked it', async () => {
  await signIn('kareem@example.com');
  await attendance.saveAttendance(today, {
    assumedPresent: inClass1.filter((id) => id !== AISHA && id !== IBRAHIM),
    assumedAway: [],
    marked: [{ id: AISHA, status: 'absent' }, { id: IBRAHIM, status: 'late', arrived_at: '00:00:00' }],
  });
  const roll = await attendance.getRoll(CLASS_1, today);
  expect(roll).toHaveLength(15);
  expect(roll.filter(({ status }) => status === 'present')).toHaveLength(13);
  expect(roll.find(({ id }) => id === AISHA)).toMatchObject({ status: 'absent', arrived_at: null });
  expect(roll.find(({ id }) => id === IBRAHIM)).toMatchObject({ status: 'late', arrived_at: '00:00:00' });
  expect((await students.getWeek(IBRAHIM, today, today)).attendance).toEqual([{ day: today, status: 'late', arrived_at: '00:00:00' }]);
  expect(await alertsFor(AISHA)).toEqual(['absence', 'absence_review']);
  expect((await attendanceOn(today)).get(YUSUF)?.marked_by).toBe(KAREEM);

  await signIn('admin@example.com');
  await attendance.saveAttendance(today, { assumedPresent: [], assumedAway: [], marked: [{ id: AISHA, status: 'late' }] });
  expect((await attendanceOn(today)).get(AISHA)).toMatchObject({ status: 'late', marked_by: '00000000-0000-4000-8000-000000000001' });
  expect(await alertsFor(AISHA)).toEqual([]); // in time, so no parent hears of it
});

test('an untouched "present" never undoes an absence that someone else marked meanwhile', async () => {
  await signIn('admin@example.com');
  await attendance.saveAttendance(today, { assumedPresent: [], assumedAway: [], marked: [{ id: AISHA, status: 'absent' }] });
  await signIn('kareem@example.com');
  await attendance.saveAttendance(today, { assumedPresent: inClass1, assumedAway: [], marked: [] }); // loaded before the absence
  const saved = await attendanceOn(today);
  expect(saved.size).toBe(15);
  expect(saved.get(AISHA)?.status).toBe('absent');
  expect(await alertsFor(AISHA)).toEqual(['absence', 'absence_review']);
});

test('a reported absence starts the attendance, and an admin decides about it', async () => {
  await signIn('parent07@example.com');
  const id = newId();
  await absences.reportAbsence(id, DAWUD, { first_day: today, last_day: today, reason: 'Fever' });
  await signIn('kareem@example.com');
  const reported = async () => {
    const roll = await attendance.getRoll(CLASS_1, today);
    const day = await lessons.getClassDay({ classId: CLASS_1, day: today, today, timeZone: NEW_YORK });
    return [roll.find((one) => one.id === DAWUD)?.reported, day.find((one) => one.id === DAWUD)?.reported];
  };
  expect(await reported()).toEqual([{ status: 'waiting', reason: 'Fever' }, true]);
  const noReport = (await attendance.getRoll(CLASS_1, addDays(today, -1))).every((one) => one.reported === null);
  expect(noReport).toBe(true);
  expect(await absences.getSchoolReports(today)).not.toHaveLength(0); // those of their own class
  await expect(absences.decideAbsence(id, 'waiting', 'excused')).rejects.toThrow(NotAllowed);
  await attendance.saveAttendance(today, { assumedPresent: [], assumedAway: [{ id: DAWUD, status: 'absent' }], marked: [] });
  expect(await alertsFor(DAWUD)).toEqual(['absence', 'absence_report', 'absence_review']);
  const alerts = async () => [
    (await students.getStudents([CLASS_1], today, NEW_YORK)).find((one) => one.id === DAWUD)?.alert,
    (await lessons.getClassDay({ classId: CLASS_1, day: today, today, timeZone: NEW_YORK }, DAWUD))[0].alert,
  ];
  expect(await alerts()).toEqual([{ state: 'reported' }, { state: 'reported' }]); // nobody has to call
  await signIn('admin@example.com');
  const all = await absences.getSchoolReports(today);
  expect(all.find((one) => one.id === id)).toMatchObject({ student_id: DAWUD, status: 'waiting', reported_by: expect.stringMatching(/Example/) });
  await absences.decideAbsence(id, 'waiting', 'excused');
  await absences.decideAbsence(id, 'waiting', 'excused'); // its answer got lost
  await expect(absences.decideAbsence(id, 'waiting', 'not_excused')).rejects.toThrow(AlreadyDecided);
  expect((await attendanceOn(today)).get(DAWUD)?.status).toBe('excused');
  expect(await alertsFor(DAWUD)).toEqual(['absence_decision']);
  await absences.decideAbsence(id, 'excused', 'not_excused');
  expect(await reported()).toEqual([null, false]);
  await asServer(`/rest/v1/absence_reports?id=eq.${id}`, 'DELETE');
  await expect(absences.decideAbsence(id, 'not_excused', 'excused')).rejects.toThrow(TakenBack);
});

test('filling in an earlier day tells nobody', async () => {
  await signIn('kareem@example.com');
  await attendance.saveAttendance(LAST_WEEK, { assumedPresent: [], assumedAway: [], marked: [{ id: AISHA, status: 'absent' }] });
  expect((await attendanceOn(LAST_WEEK)).get(AISHA)?.status).toBe('absent');
  expect(await alertsFor(AISHA)).toEqual([]);
});

test('a new student is set up, and the set-up is changed', async () => {
  await signIn('kareem@example.com');
  expect(await students.getDetails(AISHA, LAST_WEEK)).toEqual({ setup: null, finished: [], tests: [], booked: null, sabaqs: [], attendance: [] });
  await students.saveSetup(AISHA, today, SETUP);
  const saved = await students.getDetails(AISHA, LAST_WEEK);
  expect(saved.setup).toEqual(SETUP.setup);
  expect(saved.finished.map(({ juz, finished_on }) => [juz, finished_on]).sort()).toEqual([[1, today], [30, today]].sort());

  await students.saveSetup(AISHA, today, { setup: null, changes: { lines_per_page: null, print_name: null }, finished: [3], notFinished: [30] });
  await students.saveSetup(AISHA, today, { setup: null, changes: { current_juz: 4 }, finished: [], notFinished: [] }); // from a page that is older
  const after = await students.getDetails(AISHA, LAST_WEEK);
  expect(after.setup).toEqual({ ...NEW_SETUP, lines_per_page: null, print_name: null, current_juz: 4 });
  expect(after.finished.map(({ juz }) => juz).sort()).toEqual([1, 3]);

  // Someone who still saw a student without a set-up: only what they touched counts.
  await students.saveSetup(AISHA, today, { setup: { ...NEW_SETUP, surah_order: 'forward', current_juz: 5 }, changes: { current_juz: 5 }, finished: [], notFinished: [] });
  expect((await students.getDetails(AISHA, LAST_WEEK)).setup).toEqual({ ...NEW_SETUP, lines_per_page: null, print_name: null, current_juz: 5 });
});

test('a student who has left is no longer in the list, but still on the days before', async () => {
  await asServer(`/rest/v1/students?id=eq.${AISHA}`, 'PATCH', { left_on: today });
  try {
    await signIn('kareem@example.com');
    expect((await students.getStudents([CLASS_1], today, NEW_YORK)).map(({ id }) => id)).not.toContain(AISHA);
    expect((await attendance.getRoll(CLASS_1, today)).map(({ id }) => id)).not.toContain(AISHA);
    expect((await attendance.getRoll(CLASS_1, LAST_WEEK)).map(({ id }) => id)).toContain(AISHA);
  } finally {
    await asServer(`/rest/v1/students?id=eq.${AISHA}`, 'PATCH', { left_on: null });
  }
});

test('only an admin is told who is falling behind, and the next lesson or a break ends it', async () => {
  await signIn('admin@example.com');
  const before = await getWarnings();
  expect(before.find(({ student_id }) => student_id === HAROON)).toMatchObject({ no_sabaq: 8, last_sabaq: expect.any(String), unheard: [], fails: [] });
  expect(before.find(({ student_id }) => student_id === student(23))).toMatchObject({ no_sabaq: null, fails: ['dhor'] });

  const breaks = '/rest/v1/school_breaks?name=eq.Two weeks off';
  await asServer('/rest/v1/school_breaks', 'POST', { name: 'Two weeks off', starts_on: addDays(today, -14), ends_on: addDays(today, -1) });
  expect((await getWarnings()).map(({ student_id }) => student_id)).not.toContain(HAROON);
  await asServer(breaks, 'DELETE');
  expect(await getWarnings()).toEqual(before);

  const sabaq = { start_surah: 2, start_ayah: 220, end_surah: 2, end_ayah: 221, lines: 4 };
  await lessons.saveRecitation({ p_student_id: HAROON, p_day: today, p_kind: 'sabaq', p_slot: 1, p_portion: sabaq, p_mistakes: null, p_result: 'good', p_note: null, p_next: null }, newId());
  expect((await getWarnings()).map(({ student_id }) => student_id)).not.toContain(HAROON);
  await asServer(`/rest/v1/recitations?student_id=eq.${HAROON}&day=eq.${today}`, 'DELETE');

  for (const email of ['kareem@example.com', 'parent01@example.com']) {
    await signIn(email);
    await expect(getWarnings()).rejects.toMatchObject({ code: '42501' });
  }
});

test('only an admin is told what is still to enter, and on a day off nobody has anything to', async () => {
  const [{ school_days }] = await asServer<{ school_days: number[] }[]>('/rest/v1/school_settings');
  const open = (days: number[]) => asServer('/rest/v1/school_settings?id=eq.true', 'PATCH', { school_days: days });
  // Two students of Class 2 are on this schedule. Today they do not come, whatever day it is.
  const quranOnly = (days: number[]) => asServer('/rest/v1/schedules?name=eq.Quran only', 'PATCH', { days });
  await open([1, 2, 3, 4, 5, 6, 7]);
  await quranOnly([weekday(addDays(today, 1))]);
  try {
    await signIn('kareem@example.com');
    await expect(getToday(today)).rejects.toMatchObject({ code: '42501' });
    await attendance.saveAttendance(today, { assumedPresent: inClass1.slice(1), assumedAway: [], marked: [{ id: YUSUF, status: 'absent' }] });
    await signIn('admin@example.com');
    const { classes, school_break } = await getToday(today);
    expect(school_break).toBeNull();
    expect(classes.map(({ class: name, teachers, no_attendance }) => [name, teachers, no_attendance])).toEqual([['Class 1', ['Ustadh Kareem'], 0], ['Class 2', ['Ustadha Maryam'], 8]]);
    expect(classes[0].no_lesson).toHaveLength(13); // not Yusuf, who is absent, and not Aisha, who has no set-up
    expect(classes[1].no_lesson).toHaveLength(7); // not Noor, who has no set-up either
    const roll = await attendance.getRoll(CLASS_2, today);
    expect(roll.filter(({ comes }) => comes === 'not_today').map(({ id, starts_at }) => [id, starts_at])).toEqual([[student(18), '11:00:00'], [student(19), '11:00:00']]);
    expect(roll.filter(({ comes }) => comes === 'now')).toHaveLength(8);

    await asServer('/rest/v1/school_breaks', 'POST', { name: 'Two days off', starts_on: addDays(today, -1), ends_on: today });
    expect(await getToday(today)).toEqual({ classes: [], school_break: 'Two days off' });
    await signIn('parent01@example.com');
    await expect(getToday(today)).rejects.toMatchObject({ code: '42501' });
  } finally {
    await open(school_days);
    await asServer('/rest/v1/school_breaks?name=eq.Two days off', 'DELETE');
    await quranOnly([1, 2, 3, 4]);
  }
});

test.each([['behind', -1], ['ahead', 1]])('a phone whose date is a day %s goes by the day at the school', async (_, days) => {
  await signIn('kareem@example.com');
  const realNow = Date.now;
  const phone = jest.spyOn(Date, 'now').mockImplementation(() => realNow() + days * 24 * 60 * 60 * 1000);
  try {
    expect(schoolToday(NEW_YORK, new Date(Date.now()))).not.toBe(today);
    await getMe(KAREEM);
    expect(schoolToday(NEW_YORK, now())).toBe(today);
  } finally {
    phone.mockRestore();
  }
  await getMe(KAREEM); // sets the clock right again for the other tests
  expect(schoolToday(NEW_YORK, now())).toBe(today);
});

test('a session that the server no longer takes is renewed, although the phone thinks that it is still good', async () => {
  await signIn('kareem@example.com');
  const session = JSON.parse(localStorage.getItem('sb-127-auth-token') ?? '');
  localStorage.setItem('sb-127-auth-token', JSON.stringify({ ...session, access_token: `${session.access_token.slice(0, -8)}AAAAAAAA` }));
  expect(await getMe(KAREEM)).toMatchObject({ staffName: 'Ustadh Kareem' });
  expect((await students.getSchool()).classes).toHaveLength(1);
});
