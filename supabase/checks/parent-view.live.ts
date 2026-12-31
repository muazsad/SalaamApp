// What the server really sends a parent's phone, for every request the parent screens make. It needs
// the running local stack with the made-up school: `npm run parent:test`.
import { signInWithCode, signOut } from '@/features/auth/api';
import * as api from '@/features/children/api';
import { sundayOf } from '@/features/children/days';
import { firstWeek } from '@/features/children/progress';
import surahs from '@/features/quran/surahs.json';
import { addDays, schoolToday } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const secret = process.env.LOCAL_SECRET_KEY ?? '';
const student = (n: number) => `00000000-0000-4000-8000-0000000003${String(n).padStart(2, '0')}`;
const YUSUF = student(1);
const ZAYNAB = student(4);
const IDRIS = student(11);
const SAFIYA = student(12);
const ADMIN = '00000000-0000-4000-8000-000000000001';
const MARYAM = '00000000-0000-4000-8000-000000000003';
const today = schoolToday('America/New_York');

/** Every mistake count is set to this for as long as the checks run, so that it is easy to spot. */
const COUNT = 987;

const { realFetch } = globalThis as unknown as { realFetch: typeof fetch }; // see jest-environment.js
let sent: { address: string; body: unknown }[] = [];

/** As the server: no rule holds it back. For setting things up, and for looking at the truth. */
async function asServer<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await realFetch(`${url}${path}`, {
    method,
    headers: { apikey: secret, 'content-type': 'application/json', prefer: 'return=representation,resolution=merge-duplicates' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
  return (await response.json()) as T;
}

/** Signs in with a code, as the app does. The code is taken from the server, not from the inbox. */
async function signIn(email: string) {
  await signOut();
  const { email_otp } = await asServer<{ email_otp: string }>('/auth/v1/admin/generate_link', 'POST', { type: 'magiclink', email });
  await signInWithCode({ email, code: email_otp });
  sent = [];
}

/** Everything the parent screens can ask for: each child, ten weeks back, and every juz. */
async function openEverything() {
  const home = await api.getParentHome();
  for (const { id } of home.children) {
    const thisMonday = addDays(firstWeek(today), 49);
    await Promise.all([
      ...Array.from({ length: 10 }, (_, n) => addDays(thisMonday, -7 * n)).map((monday) => api.getWeek(id, monday, sundayOf(monday))),
      api.getNext(id),
      api.getProgress(id, firstWeek(today)),
      ...[1, 2, 3, 4, 30].map((juz) => api.getLastHeard(id, juz)),
    ]);
  }
  return home;
}

/** Every key and every value inside an answer. */
function* insideOf(value: unknown): Generator<unknown> {
  yield value;
  if (value !== null && typeof value === 'object') {
    for (const [key, one] of Object.entries(value)) {
      if (!Array.isArray(value)) yield key;
      yield* insideOf(one);
    }
  }
}

/** Nothing that was sent holds a mistake count, or anything about a student who is not named here. */
async function expectOnly(own: string[]) {
  expect(sent.length).toBeGreaterThan(10);
  const everyone = await asServer<{ id: string; full_name: string }[]>('/rest/v1/students?select=id,full_name');
  expect(everyone).toHaveLength(20);
  const others = everyone.filter(({ id }) => !own.includes(id)).flatMap(({ id, full_name }) => [id, full_name]);
  for (const { address, body } of sent) {
    expect(address).not.toMatch(/mistake/);
    const inside = [...insideOf(body)];
    // "mistakes" is also the name of a result, so it may be a value. It may never be a key.
    expect(inside.filter((one) => one === COUNT || others.includes(String(one)))).toEqual([]);
    expect(JSON.stringify(body)).not.toMatch(/mistakes?"\s*:/);
  }
}

type MistakeRow = { recitation_id: string; mistakes: number };
let realCounts: MistakeRow[];

beforeAll(async () => {
  realCounts = await asServer<MistakeRow[]>('/rest/v1/recitation_mistakes?select=*');
  expect(realCounts.length).toBeGreaterThan(20);
  await asServer('/rest/v1/recitation_mistakes?mistakes=gte.0', 'PATCH', { mistakes: COUNT });
  globalThis.fetch = async (address, options) => {
    const response = await realFetch(address, options);
    const text = await response.clone().text();
    sent.push({ address: String(address), body: text === '' ? null : JSON.parse(text) });
    return response;
  };
});

afterAll(async () => {
  await signOut();
  await asServer('/rest/v1/recitation_mistakes', 'POST', realCounts);
});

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
  expect((await supabase.from('students').select('id')).data).toHaveLength(11); // what they may read as a teacher
  sent = [];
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
  expect(attendance).toEqual([{ day: latest, status: 'present' }]);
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
  await expect(api.getParentHome()).rejects.toThrow();
  await expect(api.getNext(YUSUF)).rejects.toMatchObject({ code: '42501' });
});

test('every sabaq of the made-up school is a real passage', async () => {
  type Sabaq = { start_surah: number; start_ayah: number; end_surah: number; end_ayah: number };
  const sabaqs = await asServer<Sabaq[]>('/rest/v1/recitations?kind=eq.sabaq&select=start_surah,start_ayah,end_surah,end_ayah');
  expect(sabaqs.length).toBeGreaterThan(50);
  const lastAyah = (surah: number) => surahs[surah - 1].letters.length;
  expect(sabaqs.filter((one) => one.start_ayah > lastAyah(one.start_surah) || one.end_ayah > lastAyah(one.end_surah))).toEqual([]);
});
