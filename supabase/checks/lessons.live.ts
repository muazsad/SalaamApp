// A lesson all the way: a teacher saves, corrects and deletes it with the app's own code, and a parent
// reads it with the app's own code. It needs the running local stack with the made-up school:
// `npm run lessons:test`.
import { signOut } from '@/features/auth/api';
import * as parent from '@/features/children/api';
import * as api from '@/features/recitations/api';
import { NotYourStudent } from '@/features/recitations/problems';
import { edit, saveInput, startDraft, type Draft } from '@/features/recitations/form';
import { partsLeft, partsOf, recordOf } from '@/features/recitations/lesson';
import { nextAfterDelete } from '@/features/recitations/next';
import type { ClassDay, Part, Student } from '@/features/recitations/types';
import { addDays, schoolToday, type Day } from '@/lib/dates';
import { newId } from '@/lib/newId';

import { asServer, COUNT, expectNoOtherStudent, inClass1, inClass2, insideOf, sent, signIn, startWatching, stopWatching, student } from './live';

const CLASS_1 = '00000000-0000-4000-8000-000000000201';
const CLASS_2 = '00000000-0000-4000-8000-000000000202';
const YUSUF = student(1);
const AISHA = student(2);
const IDRIS = student(11);
const NEW_YORK = 'America/New_York';
const today = schoolToday(NEW_YORK);
const SABAQ: Part = { kind: 'sabaq', slot: 1 };
const PARA: Part = { kind: 'sabaq_para', slot: 1 };
const DHOR: Part = { kind: 'dhor', slot: 1 };
const DHOR_2: Part = { kind: 'dhor', slot: 2 };
const TEST: Part = { kind: 'juz_test', slot: 1 };

const on = (day: Day, classId = CLASS_1): ClassDay => ({ classId, day, today, timeZone: NEW_YORK });
const load = async (id: string, day = today) => (await api.getClassDay(on(day), id))[0];

/** What the form would send, when a teacher opens this part, enters the changes and presses Save. */
function entered(one: Student, part: Part, changes: Partial<Draft>, day = today) {
  const form = { student: one, part, day, today };
  const input = saveInput(form, edit(startDraft(form), changes));
  if (input === null) throw new Error(`Something is missing in the ${part.kind}.`);
  return input;
}
const save = async (part: Part, changes: Partial<Draft>, day = today) =>
  api.saveRecitation(entered(await load(YUSUF, day), part, { mistakes: COUNT, ...changes }, day), newId());

/** As the app does: the deleted portion is next again. */
async function remove(part: Part, day = today) {
  const { id, kind, juz, start_surah, start_ayah, end_surah, end_ayah, quarters } = recordOf(await load(YUSUF, day), part)!;
  const portion = kind === 'sabaq' ? { kind, start_surah, start_ayah, end_surah, end_ayah, ends_partway: false } : { kind, juz, quarters };
  await api.deleteRecitation(YUSUF, id, nextAfterDelete(portion as Parameters<typeof nextAfterDelete>[0]));
}

/** What Yusuf's parent sees of a day, and what is next. Nothing they were sent holds a mistake count. */
async function asParent(day = today) {
  await signIn('parent01@example.com');
  const { children } = await parent.getParentHome();
  const [{ lessons, attendance }, next] = await Promise.all([parent.getWeek(YUSUF, day, day), parent.getNext(YUSUF)]);
  for (const { address, body } of sent) {
    expect(address).not.toMatch(/mistake/);
    expect([...insideOf(body)]).not.toContain(COUNT);
    expect(JSON.stringify(body)).not.toMatch(/mistakes?"\s*:/);
  }
  return {
    latest: children.find(({ id }) => id === YUSUF)?.latest,
    lessons: Object.fromEntries(lessons.map((one) => [`${one.kind} ${one.slot}`, one])),
    attendance: attendance.map(({ status }) => status),
    next: Object.fromEntries(next.map((one) => [`${one.kind} ${one.slot}`, one])),
  };
}

const inDatabase = (id = YUSUF, day = today) =>
  asServer<{ id: string; kind: string; result: string }[]>(`/rest/v1/recitations?student_id=eq.${id}&day=eq.${day}&select=id,kind,result&order=kind,slot`);

type Rows = Record<string, unknown>[];
let nextBefore: Rows;
const NEXT = `/rest/v1/next_portions?student_id=eq.${YUSUF}`;

beforeAll(async () => {
  await startWatching();
  nextBefore = await asServer<Rows>(NEXT);
});
afterAll(stopWatching);
afterEach(async () => {
  // Back to the made-up school: nothing recorded today, and Yusuf's next portions as they were.
  for (const table of ['recitations', 'attendance']) await asServer(`/rest/v1/${table}?day=eq.${today}`, 'DELETE');
  await asServer('/rest/v1/messages?id=gte.0', 'DELETE');
  await asServer(NEXT, 'DELETE');
  await asServer('/rest/v1/next_portions', 'POST', nextBefore);
  await asServer(`/rest/v1/finished_juz?student_id=eq.${YUSUF}&juz=eq.5`, 'DELETE');
  await asServer(`/rest/v1/student_setup?student_id=eq.${YUSUF}`, 'PATCH', { current_juz: 5 });
});

test('a whole lesson: everything is filled in, saved, and there for the parent without a mistake count', async () => {
  await signIn('kareem@example.com');
  const before = await load(YUSUF);
  expect(partsLeft(before)).toEqual([SABAQ, PARA, DHOR, DHOR_2]);
  const from = startDraft({ student: before, part: SABAQ, day: today, today }).start!;
  await save(SABAQ, { end: { surah: from.surah, ayah: from.ayah + 1 }, lines: 6, result: 'good', note: 'Fluent today.' });
  await save(PARA, { result: 'mistakes' });
  await save(DHOR, { result: 'fail' });
  await save(DHOR_2, { result: 'good', mistakes: null });
  const after = await load(YUSUF);
  expect(partsLeft(after)).toEqual([]);
  expect(partsOf(after).map((part) => recordOf(after, part)?.mistakes)).toEqual([COUNT, COUNT, COUNT, null]);
  expect(after.attendance).toBe('present');

  const seen = await asParent();
  expect(seen.latest).toBe(today);
  expect(seen.attendance).toEqual(['present']);
  expect(Object.keys(seen.lessons).sort()).toEqual(['dhor 1', 'dhor 2', 'sabaq 1', 'sabaq_para 1']);
  expect(seen.lessons['sabaq 1']).toMatchObject({ start_ayah: from.ayah, end_ayah: from.ayah + 1, result: 'good', note: 'Fluent today.', teacher: 'Ustadh Kareem' });
  expect(seen.lessons['sabaq_para 1']).toMatchObject({ juz: 5, page_from: 82, result: 'mistakes' });
  expect(seen.next['sabaq 1']).toMatchObject({ start_surah: from.surah, start_ayah: from.ayah + 2 });
  expect(seen.next['sabaq_para 1']).toMatchObject({ page_from: 82, page_to: null });
  expect(seen.next['dhor 1']).toMatchObject({ juz: 2, quarters: [1, 2], is_repeat: true }); // the Fail
});

test('a correction replaces the record, and a deletion takes it away and puts it back as next', async () => {
  await signIn('kareem@example.com');
  const { start_surah, start_ayah } = (await load(YUSUF)).next.find(({ kind }) => kind === 'sabaq')!;
  const end = { surah: start_surah!, ayah: start_ayah! + 2 };
  await save(SABAQ, { end, lines: 9, result: 'fail', note: 'Again tomorrow.' });
  const [first] = await inDatabase();
  await save(SABAQ, { result: 'mistakes', note: '' });
  expect(await inDatabase()).toEqual([{ ...first, result: 'mistakes' }]);
  let seen = await asParent();
  expect(seen.lessons['sabaq 1']).toMatchObject({ end_ayah: end.ayah, result: 'mistakes', note: null });
  expect(seen.next['sabaq 1']).toMatchObject({ start_ayah: end.ayah + 1 });

  await signIn('kareem@example.com');
  await remove(SABAQ);
  expect(partsLeft(await load(YUSUF))).toContainEqual(SABAQ);
  seen = await asParent();
  expect(seen.lessons).toEqual({});
  expect(seen.next['sabaq 1']).toMatchObject({ start_surah, start_ayah, end_surah: end.surah, end_ayah: end.ayah });
});

test('an earlier day is filled in and deleted without touching what is next', async () => {
  const past = (await asServer<{ day: Day }[]>(`/rest/v1/attendance?student_id=eq.${YUSUF}&status=eq.excused&select=day`))[0].day;
  await signIn('kareem@example.com');
  const before = (await load(YUSUF)).next;
  await save(SABAQ, { start: { surah: 4, ayah: 1 }, end: { surah: 4, ayah: 2 }, lines: 8, result: 'good' }, past);
  expect((await load(YUSUF)).next).toEqual(before);
  await remove(SABAQ, past);
  expect((await load(YUSUF)).next).toEqual(before);
  expect(await inDatabase(YUSUF, past)).toEqual([]);
});

describe('a connection that drops', () => {
  test('before the lesson arrives: it fails, nothing is saved, and Retry saves it', async () => {
    await signIn('kareem@example.com');
    const input = entered(await load(YUSUF), PARA, { result: 'good', mistakes: 2 });
    const real = globalThis.fetch;
    globalThis.fetch = async () => Promise.reject(new TypeError('Network request failed'));
    const saveId = newId();
    await expect(api.saveRecitation(input, saveId)).rejects.toBeTruthy();
    globalThis.fetch = real;
    expect(await inDatabase()).toEqual([]);
    await api.saveRecitation(input, saveId);
    expect(await inDatabase()).toHaveLength(1);
  });

  test('after it arrived: the answer is lost, and sending it again changes nothing', async () => {
    await signIn('kareem@example.com');
    const real = globalThis.fetch;
    const losesAnswers = (async (address: string, options?: RequestInit) => {
      await real(address, options);
      throw new TypeError('Network request failed');
    }) as typeof fetch;
    const sendTwice = async (send: () => Promise<void>, look: () => Promise<unknown>) => {
      globalThis.fetch = losesAnswers;
      await expect(send()).rejects.toBeTruthy();
      globalThis.fetch = real;
      const once = await look();
      await send();
      expect(await look()).toEqual(once);
    };
    const everything = async () => {
      const { recitations, next, finished_juz, current_juz, attendance } = await load(YUSUF);
      return { recitations, next, finished_juz, current_juz, attendance };
    };
    const input = entered(await load(YUSUF), DHOR, { result: 'good', mistakes: 2 });
    const saveId = newId();
    await sendTwice(() => api.saveRecitation(input, saveId), everything);
    const [{ id }] = await inDatabase();
    await sendTwice(() => api.deleteRecitation(YUSUF, id, { kind: 'dhor', juz: 2, quarters: [1, 2] }), everything);
    expect(await inDatabase()).toEqual([]);
    // This one takes two steps, so only the second time gets to the end. A third time changes nothing.
    globalThis.fetch = losesAnswers;
    await expect(api.finishJuz(YUSUF, today, 5, 6)).rejects.toBeTruthy();
    globalThis.fetch = real;
    await api.finishJuz(YUSUF, today, 5, 6);
    await sendTwice(() => api.finishJuz(YUSUF, today, 5, 6), everything);
    expect(await load(YUSUF)).toMatchObject({ current_juz: 6, finished_juz: expect.arrayContaining([5]) });
  });
});

test('Retry after a lost answer never touches what someone else did meanwhile', async () => {
  await signIn('kareem@example.com');
  const [first, saveId] = [entered(await load(YUSUF), PARA, { result: 'good' }), newId()];
  await api.saveRecitation(first, saveId); // the answer got lost, so the teacher is about to press Retry
  const [{ id }] = await inDatabase();

  await signIn('admin@example.com');
  await save(PARA, { result: 'fail', page_to: 84 }); // corrects it
  const { next } = await load(YUSUF);
  await signIn('kareem@example.com');
  await api.saveRecitation(first, saveId);
  expect(await inDatabase()).toEqual([{ id, kind: 'sabaq_para', result: 'fail' }]);
  expect((await load(YUSUF)).next).toEqual(next);

  const putBack = { kind: 'sabaq_para' as const, juz: 5, page_from: 82, page_to: 83 };
  await api.deleteRecitation(YUSUF, id, putBack); // and this answer got lost
  await api.saveRecitation(first, saveId);
  expect(await inDatabase()).toEqual([]);
  await signIn('admin@example.com');
  await save(PARA, { result: 'mistakes' }); // recorded again
  const again = [await inDatabase(), (await load(YUSUF)).next];
  await signIn('kareem@example.com');
  await api.deleteRecitation(YUSUF, id, putBack);
  expect([await inDatabase(), (await load(YUSUF)).next]).toEqual(again);
});

test('a juz test is booked, taken and passed, and the juz is finished', async () => {
  await signIn('kareem@example.com');
  const day = addDays(today, 7);
  await api.bookJuzTest(YUSUF, { kind: 'juz_test', juz: 5, quarters: [1, 2, 3, 4], due_on: day });
  expect((await load(YUSUF)).next).toContainEqual(expect.objectContaining({ kind: 'juz_test', juz: 5, due_on: day }));
  await save(TEST, { result: 'good' });
  expect((await load(YUSUF)).next.map(({ kind }) => kind)).not.toContain('juz_test');
  await api.finishJuz(YUSUF, today, 5, 6);
  const { finished_juz, current_juz, heard } = await load(YUSUF);
  expect([finished_juz.includes(5), current_juz]).toEqual([true, 6]);
  expect(heard.filter(({ juz }) => juz === 5)).toEqual([{ recitation_id: (await inDatabase())[0].id, juz: 5, day: today }]);
});

test('everyone in the made-up school can be recorded at once, but the two who are new', async () => {
  await signIn('admin@example.com');
  const everyone = [...(await api.getClassDay(on(today))), ...(await api.getClassDay(on(today, CLASS_2)))];
  expect(everyone.map(({ id }) => id).sort()).toEqual([...inClass1, ...inClass2].sort());
  expect(everyone.filter((one) => one.current_juz === null).map(({ full_name }) => full_name)).toEqual(['Aisha Example', 'Noor Example']);
  for (const one of everyone.filter(({ current_juz }) => current_juz !== null)) {
    for (const part of partsOf(one)) {
      const { start, juz, page_to, quarters } = startDraft({ student: one, part, day: today, today });
      const filled = part.kind === 'sabaq' ? start : part.kind === 'sabaq_para' ? page_to : juz && quarters.length;
      // Idris and Safiya have never had a sabaq para, so their teacher still has to choose the pages.
      if (part.kind !== 'sabaq_para' || ![IDRIS, student(12)].includes(one.id)) expect([one.full_name, part.kind, Boolean(filled)]).toEqual([one.full_name, part.kind, true]);
    }
  }
});

test('the second dhor can be stopped', async () => {
  await signIn('kareem@example.com');
  await api.removeSecondDhor(YUSUF);
  expect(partsOf(await load(YUSUF))).toEqual([SABAQ, PARA, DHOR]);
});

test('when each juz was last heard is what was recorded, and nothing for a new student', async () => {
  await signIn('kareem@example.com');
  const [yusuf, aisha] = [await load(YUSUF), await load(AISHA)];
  const recorded = await asServer<{ id: string; juz: number; day: Day }[]>(`/rest/v1/recitations?student_id=eq.${YUSUF}&kind=in.(dhor,juz_test)&select=id,juz,day&order=day.desc`);
  for (const juz of [1, 2, 3, 4, 30]) {
    const days = recorded.filter((one) => one.juz === juz).map(({ day }) => day);
    // The time before is sent only when the last was today: one of today can be corrected.
    expect(yusuf.heard.filter((one) => one.juz === juz).map(({ day }) => day)).toEqual(days.slice(0, days[0] === today ? 2 : 1));
  }
  expect(aisha).toMatchObject({ current_juz: null, finished_juz: [], recitations: [], next: [], heard: [], last_para: null });
});

test('an absent student says how the alert went, today only', async () => {
  await asServer('/rest/v1/attendance', 'POST', { student_id: YUSUF, day: today, status: 'absent' });
  const past = (await asServer<{ day: Day }[]>(`/rest/v1/attendance?student_id=eq.${YUSUF}&status=eq.absent&day=lt.${today}&select=day`))[0].day;
  await signIn('kareem@example.com');
  expect(await load(YUSUF)).toMatchObject({ attendance: 'absent', alert: { state: 'waiting' } });
  expect(await load(YUSUF, past)).toMatchObject({ attendance: 'absent', alert: null });
  await save(SABAQ, { end: { surah: 4, ayah: 176 }, lines: 5, result: 'good' }); // entered before someone marked it
  expect((await load(YUSUF)).attendance).toBe('absent');
});

test('a teacher is sent only their own class, with its mistake counts', async () => {
  await signIn('kareem@example.com');
  for (let back = 0; back < 12; back++) expect((await api.getClassDay(on(addDays(today, -back)))).map(({ id }) => id).sort()).toEqual(inClass1);
  await expectNoOtherStudent(inClass1);
  expect(sent.some(({ body }) => [...insideOf(body)].includes(COUNT))).toBe(true);
  // The screens never ask for another class. If one did, it would get what a parent sees: no counts.
  const other = (await Promise.all([1, 2, 3, 4, 5, 6, 7].map((back) => api.getClassDay(on(addDays(today, -back), CLASS_2))))).flat();
  expect([...new Set(other.map(({ id }) => id))]).toEqual([IDRIS]);
  expect(other.flatMap(({ recitations }) => recitations).length).toBeGreaterThan(3);
  expect(other.flatMap(({ recitations }) => recitations).filter(({ mistakes }) => mistakes !== null)).toEqual([]);
});

test.each([
  ['a parent, for their own child', 'parent01@example.com', YUSUF],
  ['a parent, for another child', 'parent03@example.com', YUSUF],
  ['a teacher, for their own child in another class', 'kareem@example.com', IDRIS],
  ['a teacher, for another class', 'maryam@example.com', YUSUF],
  ['nobody, signed out', null, YUSUF],
])('%s cannot change a lesson in any way', async (_who, email, id) => {
  const [past] = await asServer<{ id: string; day: Day }[]>(`/rest/v1/recitations?student_id=eq.${id}&kind=eq.dhor&select=id,day&order=day.desc&limit=1`);
  const look = () => Promise.all(['recitations', 'next_portions', 'finished_juz', 'student_setup', 'attendance'].map((table) => asServer<Rows>(`/rest/v1/${table}?student_id=eq.${id}`)));
  const before = await look();
  if (email === null) await signOut();
  else await signIn(email);
  const dhor = { juz: 30, quarters: [1] };
  const input = { p_student_id: id, p_kind: 'dhor' as const, p_slot: 1, p_portion: dhor, p_mistakes: 1, p_result: 'good' as const, p_note: null, p_next: null };
  await expect(api.saveRecitation({ ...input, p_day: today }, newId())).rejects.toBeInstanceOf(NotYourStudent);
  await expect(api.saveRecitation({ ...input, p_day: past.day }, newId())).rejects.toBeInstanceOf(NotYourStudent);
  await expect(api.deleteRecitation(id, past.id, null)).rejects.toBeInstanceOf(NotYourStudent);
  await expect(api.bookJuzTest(id, { kind: 'juz_test', ...dhor })).rejects.toBeInstanceOf(NotYourStudent);
  await expect(api.finishJuz(id, today, 6, 7)).rejects.toBeInstanceOf(NotYourStudent);
  await api.removeSecondDhor(id).catch(() => null); // finds nothing to delete, or is refused
  expect(await look()).toEqual(before);
});
