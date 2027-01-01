// What the server really sends a parent's phone, for every request the parent screens make. It needs
// the running local stack with the made-up school: `npm run parent:test`.
import * as absences from '@/features/absences/api';
import { AlreadyReported, NotAllowed, WrongDay } from '@/features/absences/problems';
import { getAnnouncements, markRead } from '@/features/announcements/api';
import { signOut } from '@/features/auth/api';
import * as api from '@/features/children/api';
import { sundayOf } from '@/features/children/days';
import { firstWeek } from '@/features/children/progress';
import surahs from '@/features/quran/surahs.json';
import { addDays, schoolToday } from '@/lib/dates';
import { newId } from '@/lib/newId';
import { supabase } from '@/lib/supabase';

import { asServer, COUNT, expectNoOtherStudent, forgetSent, insideOf, sent, signIn, startWatching, stopWatching, student } from './live';

const YUSUF = student(1);
const ZAYNAB = student(4);
const IDRIS = student(11);
const SAFIYA = student(12);
const ADMIN = '00000000-0000-4000-8000-000000000001';
const MARYAM = '00000000-0000-4000-8000-000000000003';
const today = schoolToday('America/New_York');

/** Everything the parent screens can ask for: each child, ten weeks back, and every juz. */
async function openEverything() {
  const home = await api.getParentHome();
  await getAnnouncements();
  for (const { id } of home.children) {
    const thisMonday = addDays(firstWeek(today), 49);
    await Promise.all([
      ...Array.from({ length: 10 }, (_, n) => addDays(thisMonday, -7 * n)).map((monday) => api.getWeek(id, monday, sundayOf(monday))),
      api.getNext(id),
      absences.getReports(id, today),
      api.getProgress(id, firstWeek(today)),
      ...[1, 2, 3, 4, 30].map((juz) => api.getLastHeard(id, juz)),
    ]);
  }
  return home;
}

/** Nothing that was sent holds a mistake count, or anything about a student who is not named here. */
async function expectOnly(own: string[]) {
  await expectNoOtherStudent(own);
  for (const { address, body } of sent) {
    expect(address).not.toMatch(/mistake/);
    // "mistakes" is also the name of a result, so it may be a value. It may never be a key.
    expect([...insideOf(body)]).not.toContain(COUNT);
    expect(JSON.stringify(body)).not.toMatch(/mistakes?"\s*:/);
  }
}

beforeAll(startWatching);
afterAll(stopWatching);

test('a parent of two children is sent those two and no mistake count', async () => {
  await signIn('parent01@example.com');
  const home = await openEverything();
  expect(home.children.map(({ id }) => id)).toEqual([SAFIYA, YUSUF]);
  await expectOnly([YUSUF, SAFIYA]);
});

test('the other parent is sent only their own child', async () => {
  await signIn('parent02@example.com');
  const home = await openEverything();
  expect(home.children.map(({ id }) => id)).toEqual([YUSUF]);
  await expectOnly([YUSUF]);
});

test('a teacher who is a parent gets their own child, not their class', async () => {
  await signIn('kareem@example.com');
  expect((await supabase.from('students').select('id')).data).toHaveLength(16); // what they may read as a teacher
  forgetSent();
  const home = await openEverything();
  expect(home.children.map(({ id }) => id)).toEqual([IDRIS]);
  await expectOnly([IDRIS]);
});

test.each([
  ['an admin who is a parent', 'admin@example.com', ADMIN, ZAYNAB],
  ['a teacher whose child is in their own class', 'maryam@example.com', MARYAM, SAFIYA],
])('%s gets their own child in the parent view, without mistake counts', async (_who, email, profile_id, child) => {
  // These two may read the counts in the staff view, so here only the app's own requests keep them out.
  await asServer('/rest/v1/guardians', 'POST', { profile_id, student_id: child });
  try {
    await signIn(email);
    const home = await openEverything();
    expect(home.children.map(({ id }) => id)).toEqual([child]);
    await expectOnly([child]);
  } finally {
    await asServer(`/rest/v1/guardians?profile_id=eq.${profile_id}&student_id=eq.${child}`, 'DELETE');
  }
});

test('asking the server directly does not help', async () => {
  for (const [email, own, notOwn] of [
    ['parent01@example.com', YUSUF, IDRIS],
    ['kareem@example.com', IDRIS, SAFIYA],
  ]) {
    await signIn(email);
    const counts = await supabase.from('recitations').select('id, recitation_mistakes(mistakes)').eq('student_id', own);
    expect(counts.data?.length).toBeGreaterThan(20);
    expect(counts.data?.filter((one) => one.recitation_mistakes !== null)).toEqual([]);
    const counted = await supabase.from('recitations').select('id, recitation_mistakes!inner(mistakes)').eq('student_id', own);
    expect(counted.data).toEqual([]);
    const { data: ownRow } = await supabase.from('recitations').select('*').eq('student_id', own).limit(1).single();
    expect(Object.keys(ownRow ?? {}).filter((column) => /mistake/.test(column))).toEqual([]);

    expect((await api.getWeek(notOwn, addDays(today, -60), today)).lessons).toEqual([]);
    expect((await api.getWeek(notOwn, addDays(today, -60), today)).attendance).toEqual([]);
    expect(await api.getNext(notOwn)).toEqual([]);
    expect(await api.getLastHeard(notOwn, 30)).toBeNull();
    expect(await api.getProgress(notOwn, addDays(today, -60))).toEqual({ current_juz: null, finished: [], tests: [], booked: null, sabaqs: [] });
  }
});

test('the answers are what the screens expect', async () => {
  await signIn('parent01@example.com');
  const { children } = await api.getParentHome();
  const latest = children.find(({ id }) => id === YUSUF)?.latest ?? '';
  const { lessons, attendance } = await api.getWeek(YUSUF, latest, latest);
  expect(attendance).toEqual([{ day: latest, status: 'present', arrived_at: null }]);
  expect(lessons).toHaveLength(4);
  expect(lessons.find(({ kind }) => kind === 'sabaq')).toMatchObject({ teacher: 'Ustadh Kareem', note: expect.stringContaining('Juz 2') });
  const progress = await api.getProgress(YUSUF, firstWeek(today));
  expect(progress.tests.map(({ result }) => result)).toEqual(['good', 'fail']);
  expect(progress.booked?.due_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

test('an absence today is the latest day, although nothing was recited', async () => {
  await asServer('/rest/v1/attendance', 'POST', { student_id: SAFIYA, day: today, status: 'absent' });
  try {
    await signIn('parent01@example.com');
    const { children } = await api.getParentHome();
    expect(children.find(({ id }) => id === SAFIYA)?.latest).toBe(today);
  } finally {
    await asServer(`/rest/v1/attendance?student_id=eq.${SAFIYA}&day=eq.${today}`, 'DELETE');
    await asServer(`/rest/v1/messages?student_id=eq.${SAFIYA}`, 'DELETE');
  }
});

test('signed out, the parent screens get nothing', async () => {
  await signOut();
  await expect(api.getParentHome()).rejects.toThrow('Nobody is signed in.');
  await expect(api.getNext(YUSUF)).rejects.toMatchObject({ code: '42501' });
});

test('every sabaq of the made-up school is a real passage', async () => {
  type Sabaq = { start_surah: number; start_ayah: number; end_surah: number; end_ayah: number };
  const sabaqs = await asServer<Sabaq[]>('/rest/v1/recitations?kind=eq.sabaq&select=start_surah,start_ayah,end_surah,end_ayah');
  expect(sabaqs.length).toBeGreaterThan(50);
  const lastAyah = (surah: number) => surahs[surah - 1].letters.length;
  expect(sabaqs.filter((one) => one.start_ayah > lastAyah(one.start_surah) || one.end_ayah > lastAyah(one.end_surah))).toEqual([]);
});

test('a parent reports an absence once, corrects it, and takes it back', async () => {
  await signIn('parent01@example.com');
  const [wedding] = await absences.getReports(YUSUF, today);
  expect(wedding).toMatchObject({ reason: 'A wedding in the family', status: 'excused' });
  const id = newId();
  const row = { first_day: today, last_day: today, reason: 'Fever' };
  await absences.reportAbsence(id, YUSUF, row);
  await absences.reportAbsence(id, YUSUF, row); // its answer got lost
  await absences.reportAbsence(id, YUSUF, { ...row, last_day: addDays(today, 1) });
  expect(await absences.getReports(YUSUF, today)).toEqual([{ id, ...row, last_day: addDays(today, 1), status: 'waiting' }, wedding]);

  await expect(absences.reportAbsence(newId(), YUSUF, row)).rejects.toThrow(AlreadyReported);
  await expect(absences.reportAbsence(newId(), YUSUF, { ...row, first_day: addDays(today, -1) })).rejects.toThrow(WrongDay);
  await expect(absences.reportAbsence(newId(), IDRIS, row)).rejects.toThrow(NotAllowed);
  await signIn('parent02@example.com'); // the other parent sees it, and may take it back
  expect(await absences.getReports(YUSUF, today)).toHaveLength(2);
  await absences.takeBackAbsence(id);
  await absences.takeBackAbsence(id);
  expect(await absences.getReports(YUSUF, today)).toEqual([wedding]);
  await expect(absences.decideAbsence(wedding.id, 'excused', 'not_excused')).rejects.toThrow(NotAllowed);
});

test('a parent gets the announcements for their children, and reads each once', async () => {
  const seen = async () => (await getAnnouncements()).map(({ classes, is_new }) => [classes, is_new]);
  await signIn('parent01@example.com');
  expect(await seen()).toEqual([[null, true], [['Class 1'], true], [null, false]]);
  const [, library] = await getAnnouncements();
  await markRead(library.id);
  await markRead(library.id); // its answer got lost
  expect(await seen()).toEqual([[null, true], [['Class 1'], false], [null, false]]);
  await signIn('parent02@example.com');
  expect(await seen()).toEqual([[null, true], [['Class 1'], true], [null, true]]);
  await signIn('kareem@example.com'); // teaches Class 1, and has a child in Class 2
  expect(await seen()).toEqual([[null, true], [null, true]]);
  await asServer(`/rest/v1/announcement_reads?announcement_id=eq.${library.id}`, 'DELETE');
});
