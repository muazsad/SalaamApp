// The messages of section 5, on the running local stack with the made-up school: `npm run messages:test`.
// It runs the sender itself, with the clock moved where a test needs it, and the stand-in for Expo's
// push service (scripts/fake-push.mjs) receives what would have gone to phones. A few tests at the end
// go through the real Edge Function and its schedule.
//
// The database's own clock cannot be moved, so `later()` makes the queue older instead.
import { createClient } from '@supabase/supabase-js';

import { decideAbsence, reportAbsence, takeBackAbsence } from '@/features/absences/api';
import { saveAttendance } from '@/features/attendance/api';
import type { AttendanceStatus } from '@/features/attendance/status';
import { getAnnouncements, markRead } from '@/features/announcements/api';
import { deleteMyAccount } from '@/features/auth/api';
import { deletePhone, savePhone } from '@/features/messages/api';
import { addAnnouncement, addPerson, changeAnnouncement, deleteAnnouncement, getEveryone, removePerson } from '@/features/people/api';
import { getStudents } from '@/features/students/api';
import { addDays, dayText, schoolToday } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import type { MessageData } from '../functions/_shared/messages';
import { expoPush, type PushService } from '../functions/send-messages/push';
import { runSender } from '../functions/send-messages/run';
import { asServer, COUNT, insideOf, signIn, startWatching, stopWatching, student } from './live';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const secret = process.env.LOCAL_SECRET_KEY ?? '';
// See jest-environment.js.
const { realFetch, runProgram, startScript } = globalThis as unknown as {
  realFetch: typeof fetch;
  runProgram: (name: string, args: string[], input?: string) => string;
  startScript: (path: string) => () => void;
};

const FAKE = 'http://127.0.0.1:18330';
const person = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;
const ADMIN = '00000000-0000-4000-8000-000000000001';
const KAREEM = '00000000-0000-4000-8000-000000000002'; // teaches Class 1, and is a parent of Idris
const MARYAM = '00000000-0000-4000-8000-000000000003';
const [MOTHER, FATHER, PARENT_3] = [person(1), person(2), person(3)];
const [YUSUF, AISHA, IBRAHIM, IDRIS, SAFIYA] = [student(1), student(2), student(3), student(11), student(12)];
const today = schoolToday('America/New_York');
const WEDNESDAY = '2027-01-06';
const REASON = 'Chickenpox'; // of every report that is made here
const WORDS = 'Yusuf has chickenpox'; // in every announcement that is made here
const announcement = (n: number) => `00000000-0000-4000-8000-0000000008${String(n).padStart(2, '0')}`;
const at = (time: string) => new Date(time);

// The stand-in ------------------------------------------------------------------

type Received = { to: string; title: string; body: string; data: MessageData; collapseId: string; sound: string; priority: string; channelId: string };
type Behaviour = { mode?: string; wait?: number; tickets?: Record<string, string>; receipts?: Record<string, string>; spoils?: string[] };
type FakeState = { requests: { path: string; size: number }[]; messages: Received[] };

const fake = async <T>(method: string, body?: Behaviour): Promise<T> =>
  (await (await realFetch(`${FAKE}/test`, { method, body: body && JSON.stringify(body) })).json()) as T;
const behave = (behaviour: Behaviour) => fake('PATCH', behaviour);
/** Everything that reached a phone, oldest first. */
const received = async () => (await fake<FakeState>('GET')).messages.reverse();
const sends = async () => (await fake<FakeState>('GET')).requests.filter(({ path }) => path.endsWith('send'));
/** The titles that one phone got, oldest first. */
const titlesOn = async (phone: string) => (await received()).filter(({ to }) => to === phone).map(({ title }) => title);

// The school ---------------------------------------------------------------------

/** Straight into the database, for what no part of the app can do. */
const sql = (command: string) =>
  runProgram('docker', ['exec', '-i', 'supabase_db_controlpad', 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1'], command);
/** The tables of the whole database that hold this text anywhere, the logins and the schedule's own among them. */
const tablesWith = (text: string) =>
  sql(`select string_agg(name, ', ' order by name) from (
         select schemaname || '.' || tablename as name,
                (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %I.%I t where t::text like %L', schemaname, tablename, '%${text}%'), false, true, '')))[1]::text::int as n
         from pg_catalog.pg_tables where schemaname not in ('pg_catalog', 'information_schema', 'supabase_migrations')) found where n > 0`);
/** What every part of the server has written in its log since these checks began. */
const began = new Date().toISOString();
const logs = () =>
  ['kong', 'rest', 'auth', 'db', 'edge_runtime'].map((part) => runProgram('sh', ['-c', `docker logs --since ${began} supabase_${part}_controlpad 2>&1`])).join('\n');
/** Makes everything in the queue this much older. */
const later = (minutes: number) =>
  sql(`update public.messages set send_after = send_after - interval '${minutes} minutes' where send_after <> 'infinity';
       update public.push_tickets set created_at = created_at - interval '${minutes} minutes';`);

const phone = (name: string) => `ExponentPushToken[${name}]`;
/** Signs in on phones. They were registered an hour ago, so that a test can look at what happens since. */
const give = (profile_id: string, ...names: string[]) =>
  asServer('/rest/v1/push_tokens', 'POST', names.map((name) => ({ token: phone(name), profile_id, updated_at: new Date(Date.now() - 3_600_000).toISOString() })));
const phonesOf = async (profile_id: string) => (await asServer<{ token: string }[]>(`/rest/v1/push_tokens?profile_id=eq.${profile_id}&order=token`)).map(({ token }) => token);

type Row = { id: number; profile_id: string; student_id: string; kind: string; title: string; send_after: string; sent_at: string | null; attempts: number; last_error: string | null };
const queue = (filter = '') => asServer<Row[]>(`/rest/v1/messages?order=id${filter}`);
const change = (settings: Record<string, unknown>) => asServer('/rest/v1/school_settings?id=eq.true', 'PATCH', settings);

/** What the teacher's phone does on Save. */
const mark = (id: string, status: AttendanceStatus) => saveAttendance(today, { assumedPresent: [], assumedAway: [], marked: [{ id, status }] });

const SABAQ = { kind: 'sabaq', start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76, lines: 6, result: 'good', recorded_by: KAREEM };
/** A lesson that was saved at this moment, by default long before the message time. */
const record = async (student_id: string, day: string, rest: Record<string, unknown> = {}) => {
  const [{ id }] = await asServer<{ id: string }[]>('/rest/v1/recitations', 'POST', { ...SABAQ, student_id, day, updated_at: `${day}T15:00:00Z`, ...rest });
  await asServer('/rest/v1/recitation_mistakes', 'POST', { recitation_id: id, mistakes: COUNT });
  return id;
};

// The sender ---------------------------------------------------------------------

const server = createClient<Database>(url, secret, { auth: { persistSession: false } });
/** One run. The clock is the real one, unless a test moves it. */
const run = (now = new Date(), push: PushService = expoPush({ address: FAKE, waitMs: 1500 })) => runSender({ server, push, now });
const TOMORROW = () => new Date(Date.now() + 24 * 3_600_000);

let stopFake: () => void;
let settings: Record<string, unknown>;

beforeAll(async () => {
  stopFake = startScript('scripts/fake-push.mjs');
  for (let tries = 0; !(await fake('GET').catch(() => null)); tries++) {
    if (tries === 40) throw new Error('The stand-in for the push service did not start.');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await startWatching(); // gives every mistake count a number that is easy to spot
  globalThis.fetch = realFetch;
  [settings] = await asServer<Record<string, unknown>[]>('/rest/v1/school_settings');
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await asServer('/rest/v1/messages?id=gte.0', 'DELETE'); // about an absence and the announcements in the made-up school
});
afterAll(async () => {
  await stopWatching();
  stopFake();
});
beforeEach(async () => {
  jest.mocked(console.error).mockClear();
  await fake('PUT', {});
  await change({ school_days: [] }); // only the tests of the daily record want one, whatever day it is now
});
afterEach(async () => {
  const [messages, links, students] = await Promise.all([
    received(),
    asServer<{ profile_id: string; student_id: string }[]>('/rest/v1/guardians'),
    asServer<{ id: string; full_name: string }[]>('/rest/v1/students?select=id,full_name'),
  ]);

  // Back to the made-up school.
  await asServer(`/rest/v1/attendance?day=gte.${today}`, 'DELETE');
  await asServer(`/rest/v1/recitations?day=gte.${today}`, 'DELETE');
  await asServer(`/rest/v1/absence_reports?reason=eq.${REASON}`, 'DELETE');
  await asServer(`/rest/v1/announcements?text=like.${encodeURIComponent(WORDS)}*`, 'DELETE');
  await asServer('/rest/v1/messages?id=gte.0', 'DELETE');
  await asServer('/rest/v1/push_tickets?id=neq.none', 'DELETE');
  await asServer('/rest/v1/push_tokens?token=neq.none', 'DELETE');
  await change(settings);

  // Whatever the test was about: nobody was sent a mistake count, or anything about another child. The
  // numbers of the messages and the stand-in's own clock are left out, because they can hold 987 by chance.
  const owners = new Map(owned.map(([token, owner]) => [token, owner]));
  for (const message of messages) {
    expect(JSON.stringify({ ...message, data: { ...message.data, message: null }, collapseId: null, tag: null, at: null })).not.toContain(String(COUNT));
    const owner = owners.get(message.to);
    if (owner === ADMIN || owner === MARYAM) continue;
    const own = links.filter(({ profile_id }) => profile_id === owner).map(({ student_id }) => student_id);
    const others = students.filter(({ id }) => !own.includes(id)).flatMap(({ id, full_name }) => [id, full_name]);
    for (const other of others) expect(JSON.stringify(message)).not.toContain(other);
  }
  // Nobody can read on a locked phone why a child was away, or what the school wrote.
  expect(JSON.stringify(messages)).not.toContain(REASON);
  expect(JSON.stringify(messages)).not.toContain(WORDS);
  // No name and no phone was written to the log.
  const log = JSON.stringify(jest.mocked(console.error).mock.calls);
  for (const { full_name } of students) expect(log).not.toContain(full_name);
  expect(log).not.toContain('PushToken');
  expect(log).not.toContain(REASON);
  expect(log).not.toContain(WORDS);
});

const PHONES = { admin: phone('admin'), mother: phone('mother'), father: phone('father'), tablet: phone('father-tablet'), kareem: phone('kareem'), parent3: phone('parent3') };
const owned: [string, string][] = [
  [PHONES.admin, ADMIN],
  [PHONES.mother, MOTHER],
  [PHONES.father, FATHER],
  [PHONES.tablet, FATHER],
  [PHONES.kareem, KAREEM],
  [PHONES.parent3, PARENT_3],
  [phone('second-admin'), MARYAM], // while she is an admin
  [phone('leaver'), MOTHER], // of someone with the same child, whose account is gone by the time this is looked at
];

describe('an absence today', () => {
  beforeEach(async () => {
    await signIn('kareem@example.com');
    await Promise.all([give(ADMIN, 'admin'), give(MOTHER, 'mother'), give(FATHER, 'father', 'father-tablet')]);
  });

  test('admins hear after two minutes, in one notice with all the names, and parents after the wait', async () => {
    await saveAttendance(today, { assumedPresent: [], assumedAway: [], marked: [{ id: YUSUF, status: 'absent' }, { id: AISHA, status: 'absent' }] });
    later(1.9);
    await run();
    expect(await received()).toEqual([]);

    later(0.2);
    await run();
    const notices = await received();
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({
      to: PHONES.admin,
      title: '2 students are marked absent',
      body: 'Aisha Example and Yusuf Example. If one is wrong, please correct it before parents are told.',
      data: { open: 'attendance' },
      priority: 'high', // reaches a locked phone
      sound: 'default',
      channelId: 'default',
    });

    later(57.5); // 59.6 minutes in all
    await run();
    expect(await received()).toHaveLength(1);
    later(0.5);
    await run();
    await run();
    // Each parent once, and on both phones of the parent who has two.
    expect((await received()).slice(1).map(({ to }) => to).sort()).toEqual([PHONES.tablet, PHONES.father, PHONES.mother]);
    expect((await received())[1]).toMatchObject({ title: 'Yusuf Example is absent today', data: { open: 'day', child: YUSUF, day: today } });
    // Aisha's parent only has a phone number, so staff see that nobody was reached.
    expect((await queue(`&student_id=eq.${AISHA}&kind=eq.absence`))[0]).toMatchObject({ sent_at: null, last_error: 'no_phone', attempts: 1 });
  });

  test('two teachers who save at different times give two notices', async () => {
    await mark(YUSUF, 'absent');
    later(2);
    await run();
    await mark(IBRAHIM, 'absent');
    later(2);
    await run();
    expect(await titlesOn(PHONES.admin)).toEqual(['Yusuf Example is marked absent', 'Ibrahim Example is marked absent']);
  });

  test('parents are told on time, also when no admin has a phone', async () => {
    await asServer(`/rest/v1/push_tokens?profile_id=eq.${ADMIN}`, 'DELETE');
    await mark(YUSUF, 'absent');
    later(60);
    await run();
    expect(await titlesOn(PHONES.mother)).toEqual(['Yusuf Example is absent today']);
    expect((await queue('&kind=eq.absence_review'))[0].last_error).toBe('no_phone');
  });

  test('the wait is the school’s own', async () => {
    await change({ absence_alert_minutes: 5 });
    await mark(YUSUF, 'absent');
    later(5);
    await run();
    expect(await titlesOn(PHONES.mother)).toEqual(['Yusuf Example is absent today']);
  });

  test.each(['present', 'late', 'excused'] as const)('corrected to %s in time, parents hear nothing at all', async (status) => {
    await mark(YUSUF, 'absent');
    later(59);
    await run();
    await mark(YUSUF, status);
    later(120);
    await run();
    expect((await received()).map(({ to }) => to)).toEqual([PHONES.admin]);
  });

  test.each([
    ['late', ['Yusuf Example is absent today', 'Yusuf Example is at school'], 'Arrived late today.'],
    ['present', ['Yusuf Example is absent today', 'Yusuf Example is at school'], 'The earlier absence message was a mistake.'],
    ['excused', ['Yusuf Example is absent today'], 'If you think this is a mistake, please contact the school.'],
  ] as const)('corrected to %s after the alert, parents hear what is true', async (status, titles, body) => {
    await mark(YUSUF, 'absent');
    later(60);
    await run();
    await mark(YUSUF, status);
    await run();
    expect(await titlesOn(PHONES.mother)).toEqual(titles);
    expect((await received()).at(-1)?.body).toBe(body);
  });

  test('absent, corrected, absent again, corrected again: the last message is always the true one', async () => {
    await mark(YUSUF, 'absent');
    later(60);
    await run();
    await mark(YUSUF, 'late');
    await run();
    await mark(YUSUF, 'absent');
    await run();
    expect(await titlesOn(PHONES.mother)).toHaveLength(2); // two minutes, not at once
    later(2);
    await run();
    await mark(YUSUF, 'present');
    await run();
    const absent = 'Yusuf Example is absent today';
    const here = 'Yusuf Example is at school';
    expect(await titlesOn(PHONES.mother)).toEqual([absent, here, absent, here]);
    expect((await received()).at(-1)?.body).toBe('The earlier absence message was a mistake.');
  });

  test('excused sends nothing, and neither does a past day', async () => {
    await mark(YUSUF, 'excused');
    await saveAttendance('2026-12-28', { assumedPresent: [], assumedAway: [], marked: [{ id: AISHA, status: 'absent' }] });
    try {
      later(120);
      await run();
      expect(await received()).toEqual([]);
      expect(await queue()).toEqual([]);
    } finally {
      await asServer(`/rest/v1/attendance?day=eq.2026-12-28&student_id=eq.${AISHA}`, 'DELETE');
    }
  });

  test('a recitation does not cancel an absence', async () => {
    await mark(YUSUF, 'absent');
    await record(YUSUF, today);
    later(60);
    await run();
    expect(await titlesOn(PHONES.mother)).toEqual(['Yusuf Example is absent today']);
  });

  test('an alert that is a day late is never sent, because it would not be true', async () => {
    await mark(YUSUF, 'absent');
    later(60);
    await run(TOMORROW());
    expect(await received()).toEqual([]);
    expect((await queue()).map(({ last_error, send_after }) => [last_error, send_after])).toEqual(Array(3).fill(['too_late', 'infinity']));
  });

  test('someone who is no longer an admin, or no longer this child’s parent, gets nothing', async () => {
    await mark(YUSUF, 'absent');
    sql(`insert into public.staff values ('${PARENT_3}', 'Another admin', true, true);
         update public.staff set is_active = false where profile_id = '${ADMIN}';
         delete from public.guardians where profile_id = '${FATHER}'`);
    try {
      later(60);
      await run();
      expect((await received()).map(({ to }) => to)).toEqual([PHONES.mother]);
    } finally {
      sql(`update public.staff set is_active = true where profile_id = '${ADMIN}';
           delete from public.staff where profile_id = '${PARENT_3}';
           insert into public.guardians values ('${FATHER}', '${YUSUF}')`);
    }
  });
});

describe('phones', () => {
  beforeEach(async () => {
    await signIn('kareem@example.com');
    await mark(YUSUF, 'absent');
    later(60);
  });
  const toFather = () => queue(`&profile_id=eq.${FATHER}`).then(([row]) => row);

  test('a parent who gets the app later is told then', async () => {
    await run();
    expect(await toFather()).toMatchObject({ sent_at: null, last_error: 'no_phone' });
    await give(FATHER, 'father');
    await run();
    expect(await received()).toEqual([]);
    later(10);
    await run();
    expect(await titlesOn(PHONES.father)).toEqual(['Yusuf Example is absent today']);
    expect(await toFather()).toMatchObject({ last_error: null, attempts: 2 });
  });

  test('a phone that Expo says is gone is forgotten at once, and the other one still gets it', async () => {
    await give(FATHER, 'father', 'father-tablet');
    await behave({ tickets: { [PHONES.father]: 'DeviceNotRegistered' } });
    await run();
    expect(await phonesOf(FATHER)).toEqual([PHONES.tablet]);
    expect(await toFather()).toMatchObject({ sent_at: expect.any(String), last_error: null });
  });

  test('a parent whose only phone is gone counts as not reached', async () => {
    await give(FATHER, 'father');
    await behave({ tickets: { [PHONES.father]: 'DeviceNotRegistered' } });
    await run();
    expect(await phonesOf(FATHER)).toEqual([]);
    expect(await toFather()).toMatchObject({ sent_at: null, last_error: 'no_phone' });
  });

  test('an app that was deleted shows up 15 minutes later: the phone goes, and staff see it was not delivered', async () => {
    await Promise.all([give(FATHER, 'father'), give(MOTHER, 'mother')]);
    await behave({ receipts: { [PHONES.father]: 'DeviceNotRegistered' } });
    await run();
    expect(await toFather()).toMatchObject({ sent_at: expect.any(String), last_error: null });
    later(14);
    await run();
    expect(await phonesOf(FATHER)).toEqual([PHONES.father]);
    later(2);
    await run();
    expect(await phonesOf(FATHER)).toEqual([]);
    expect(await phonesOf(MOTHER)).toEqual([PHONES.mother]);
    expect((await toFather()).last_error).toBe('not_delivered');
    expect((await queue(`&profile_id=eq.${MOTHER}`))[0].last_error).toBeNull();
    expect(await asServer('/rest/v1/push_tickets')).toEqual([]);
    expect(await titlesOn(PHONES.father)).toHaveLength(1); // it is not sent again
  });

  test('one phone that got it is enough, also when the answers come at different times', async () => {
    await give(FATHER, 'father', 'father-tablet');
    await behave({ receipts: { [PHONES.father]: 'InvalidCredentials', [PHONES.tablet]: 'unknown' } });
    await run();
    later(16);
    await run();
    expect(await asServer('/rest/v1/push_tickets')).toHaveLength(2);
    await behave({ receipts: { [PHONES.father]: 'InvalidCredentials' } });
    await run();
    expect(await asServer('/rest/v1/push_tickets')).toEqual([]);
    expect((await toFather()).last_error).toBeNull();
    expect(await phonesOf(FATHER)).toHaveLength(2); // the phones are fine, it is our key that is not
  });

  test('a phone that came back since is kept', async () => {
    await give(FATHER, 'father');
    await behave({ receipts: { [PHONES.father]: 'DeviceNotRegistered' } });
    await run();
    later(16);
    await signIn('parent02@example.com');
    sql(`update public.push_tokens set updated_at = now()`); // the app was put back and opened
    await run();
    expect(await phonesOf(FATHER)).toEqual([PHONES.father]);
  });

  test('a ticket without an answer is dropped after a day', async () => {
    await give(FATHER, 'father');
    await behave({ receipts: { [PHONES.father]: 'unknown' } });
    await run();
    later(23 * 60);
    await run();
    expect(await asServer('/rest/v1/push_tickets')).toHaveLength(1);
    later(61);
    await run();
    expect(await asServer('/rest/v1/push_tickets')).toEqual([]);
    expect((await toFather()).last_error).toBeNull();
  });

  test('a phone with an address that cannot be one does not hold up the others', async () => {
    await give(MOTHER, 'mother');
    await asServer('/rest/v1/push_tokens', 'POST', { token: 'nonsense', profile_id: FATHER });
    await run();
    expect((await received()).map(({ to }) => to)).toEqual([PHONES.mother]);
    expect((await toFather()).last_error).toBe('no_phone');
  });
});

describe('when something breaks', () => {
  beforeEach(async () => {
    await signIn('kareem@example.com');
    await Promise.all([give(MOTHER, 'mother'), give(FATHER, 'father')]);
    await mark(YUSUF, 'absent');
    later(60);
  });
  const alerts = () => queue('&kind=eq.absence');

  test.each([
    ['is busy', { mode: 'busy' }, 'http_503', 0],
    ['asks to slow down', { mode: 'too_many' }, 'TOO_MANY_REQUESTS', 0],
    ['does not let us in', { mode: 'no_access' }, 'UNAUTHORIZED', 0],
    ['breaks the connection', { mode: 'hang_up' }, 'unreachable', 0],
    ['answers with a web page', { mode: 'no_json' }, 'bad_answer', 0],
    ['is too slow', { mode: 'slow', wait: 2500 }, 'unreachable', 2],
    ['takes the messages and then breaks the connection', { mode: 'take_then_hang_up' }, 'unreachable', 2],
    ['loses a ticket', { mode: 'too_few' }, 'bad_answer', 2],
  ])('a push service that %s is tried again ten minutes later', async (_, behaviour, why, alreadyThere) => {
    await behave(behaviour);
    await run();
    expect((await alerts()).map(({ sent_at, last_error, attempts }) => [sent_at, last_error, attempts])).toEqual(Array(2).fill([null, why, 1]));
    await behave({ mode: 'normal' });
    await run();
    expect(await received()).toHaveLength(alreadyThere);
    later(10);
    await run();
    // When it is not known whether Expo took them, they go twice rather than not at all. Both carry
    // the same mark, so on the phone the second takes the place of the first.
    const all = await received();
    expect(all).toHaveLength(alreadyThere + 2);
    expect(new Set(all.map(({ to, collapseId }) => `${to} ${collapseId}`)).size).toBe(2);
    expect((await alerts()).every(({ sent_at, last_error }) => sent_at !== null && last_error === null)).toBe(true);
  });

  test('half of a request failing leaves only that half for later', async () => {
    await behave({ tickets: { [PHONES.father]: 'MessageRateExceeded' } });
    await run();
    expect((await queue(`&profile_id=eq.${FATHER}`))[0]).toMatchObject({ sent_at: null, last_error: 'MessageRateExceeded' });
    await behave({ tickets: {} });
    later(10);
    await run();
    expect([await titlesOn(PHONES.mother), await titlesOn(PHONES.father)]).toEqual([['Yusuf Example is absent today'], ['Yusuf Example is absent today']]);
  });

  test('a phone that spoils the whole request holds up nobody else', async () => {
    await behave({ spoils: [PHONES.father] });
    await run();
    expect((await received()).map(({ to }) => to)).toEqual([PHONES.mother]);
  });

  test('it gives up after five tries', async () => {
    await behave({ mode: 'busy' });
    for (let n = 0; n < 7; n++) {
      await run();
      later(10);
    }
    expect(await sends()).toHaveLength(5);
    expect((await alerts()).map(({ attempts, sent_at }) => [attempts, sent_at])).toEqual([[5, null], [5, null]]);
  });

  /** Expo takes the messages, and then the sender crashes before it can say so in the database. */
  const crashing = (): PushService => {
    const push = expoPush({ address: FAKE });
    return {
      ...push,
      send: async (messages) => {
        await push.send(messages);
        throw new Error('crash');
      },
    };
  };

  test('a crash between sending and marking sends the alert once more, never less', async () => {
    expect((await run(undefined, crashing())).failed).toEqual(['sent']);
    expect((await alerts()).every(({ sent_at }) => sent_at === null)).toBe(true);
    later(10);
    await run();
    later(10);
    await run();
    expect(await titlesOn(PHONES.mother)).toHaveLength(2);
  });

  test('corrected after such a crash, parents get the correction and never the alert again', async () => {
    await run(undefined, crashing());
    await mark(YUSUF, 'present');
    later(10);
    await run();
    later(60);
    await run();
    expect(await titlesOn(PHONES.mother)).toEqual(['Yusuf Example is absent today', 'Yusuf Example is at school']);
  });

  /** Something the teacher does while the messages are on their way to Expo. */
  const meanwhile = (act: () => Promise<unknown>): PushService => {
    const push = expoPush({ address: FAKE });
    return {
      ...push,
      send: async (messages) => {
        const outcomes = await push.send(messages);
        await act();
        return outcomes;
      },
    };
  };

  test('corrected while it is being sent, the alert counts as sent and the correction follows', async () => {
    await run(undefined, meanwhile(() => mark(YUSUF, 'late')));
    expect((await alerts()).every(({ sent_at }) => sent_at !== null)).toBe(true);
    await run();
    later(60);
    await run();
    expect(await titlesOn(PHONES.mother)).toEqual(['Yusuf Example is absent today', 'Yusuf Example is at school']);
  });

  test('corrected and marked absent again while a slow sender is still at it, the new alert still goes out', async () => {
    await run(undefined, meanwhile(async () => {
      await mark(YUSUF, 'present');
      await run(); // another sender tells parents that Yusuf is at school
      await mark(YUSUF, 'absent');
    }));
    later(2);
    await run();
    expect(await titlesOn(PHONES.mother)).toEqual(['Yusuf Example is absent today', 'Yusuf Example is at school', 'Yusuf Example is absent today']);
    expect((await alerts()).every(({ sent_at }) => sent_at !== null)).toBe(true);
  });

  test('daily records that cannot be queued do not hold up an absence alert', async () => {
    const broken = new Proxy(server, {
      get: (target, name) => (name === 'from' ? (table: 'messages') => target.from(table === ('recitations' as string) ? ('nothing' as 'messages') : table) : Reflect.get(target, name)),
    });
    await record(YUSUF, today);
    await change({ daily_message_at: '00:00', school_days: [1, 2, 3, 4, 5, 6, 7] });
    const result = await runSender({ server: broken, push: expoPush({ address: FAKE }), now: new Date() });
    expect(result.failed).toEqual(['queued']);
    expect(await titlesOn(PHONES.mother)).toEqual(['Yusuf Example is absent today']);
  });
});

describe('a reported absence', () => {
  const ADMIN_2 = MARYAM; // for these tests only
  const PHONE_2 = phone('second-admin');
  const report = (n: number) => `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
  const as = async (who: 'parent01' | 'parent02' | 'kareem' | 'admin' | 'maryam', act: () => Promise<unknown>) => {
    await signIn(`${who}@example.com`);
    await act();
  };
  /** Yusuf's mother reports it, for days that count from today. */
  const reports = (n = 1, first = 0, last = first, child = YUSUF) =>
    as('parent01', () => reportAbsence(report(n), child, { first_day: addDays(today, first), last_day: addDays(today, last), reason: REASON }));
  const decides = (seen: 'waiting' | 'excused' | 'not_excused', to: 'excused' | 'not_excused', n = 1) => as('admin', () => decideAbsence(report(n), seen, to));
  const [EXCUSED, NOT_EXCUSED] = ['Yusuf Example: absence excused', 'Yusuf Example: absence not excused'];
  const REPORTED = 'Absence reported for Yusuf Example';

  beforeEach(async () => {
    sql(`update public.staff set is_admin = true where profile_id = '${ADMIN_2}'`);
    await Promise.all([give(ADMIN, 'admin'), give(ADMIN_2, 'second-admin'), give(MOTHER, 'mother'), give(FATHER, 'father')]);
  });
  afterEach(() => void sql(`update public.staff set is_admin = false where profile_id = '${ADMIN_2}'`));

  test('every admin hears after two minutes, and a tap leads to the summary', async () => {
    await reports();
    later(1.9);
    await run();
    expect(await received()).toEqual([]);
    later(0.2);
    await Promise.all([run(), run(), run(), run(), run()]); // five senders at once
    const notices = await received();
    expect(notices.map(({ to }) => to).sort()).toEqual([PHONES.admin, PHONE_2].sort());
    for (const notice of notices) {
      expect(notice).toMatchObject({ title: REPORTED, body: 'Open the app to see the days and to answer.', priority: 'high' });
      expect(notice.data).toEqual({ message: expect.any(Number), open: 'reports' });
    }
  });

  test('reports that come close together are one notice, apart from the students who were marked', async () => {
    await reports(1);
    await reports(2, 20, 25); // weeks ahead
    await reports(3, 0, 0, SAFIYA);
    await as('kareem', () => mark(IBRAHIM, 'absent'));
    later(2);
    await run();
    expect((await received()).filter(({ to }) => to === PHONES.admin).map(({ title, body, data }) => [title, body, data.open]).sort()).toEqual([
      ['3 absences reported', 'Safiya Example and Yusuf Example. Open the app to see the days and to answer.', 'reports'],
      ['Ibrahim Example is marked absent', 'If this is wrong, please correct it before parents are told.', 'attendance'],
    ]);
  });

  test('sent again after a lost answer it is one report and one notice, and a correction adds none', async () => {
    await reports();
    await reports();
    later(2);
    await run();
    await reports(1, 1, 2);
    later(60);
    await run();
    expect(await titlesOn(PHONES.admin)).toEqual([REPORTED]);
  });

  test('taken back or answered in time, no admin is told', async () => {
    await reports(1);
    await as('parent02', () => takeBackAbsence(report(1))); // the other parent may
    await reports(2, 3);
    await decides('waiting', 'not_excused', 2);
    later(60);
    await run();
    expect((await received()).map(({ to }) => to)).toEqual([PHONES.mother]);
  });

  test('someone who stops being an admin before it goes out is not told', async () => {
    await reports();
    sql(`update public.staff set is_active = false where profile_id = '${ADMIN_2}'`);
    try {
      later(2);
      await run();
      expect((await received()).map(({ to }) => to)).toEqual([PHONES.admin]);
    } finally {
      sql(`update public.staff set is_active = true where profile_id = '${ADMIN_2}'`);
    }
  });

  test('the parent who reported it hears the decision with its days, and nobody else does', async () => {
    await reports(1, 3, 5);
    await decides('waiting', 'excused');
    await decides('waiting', 'excused'); // the first answer got lost
    later(1.9);
    await run();
    expect(await received()).toEqual([]);
    later(0.1);
    await Promise.all([run(), run(), run(), run(), run()]);
    const messages = await received();
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({ to: PHONES.mother, title: EXCUSED, body: `${dayText(addDays(today, 3))} to ${dayText(addDays(today, 5))}.` });
    expect(messages[0].data).toEqual({ message: expect.any(Number), open: 'day', child: YUSUF, day: today });
  });

  test('a decision about an absence that is over opens its last day, and is still told a day late', async () => {
    await reports();
    await decides('waiting', 'not_excused');
    later(2);
    await run(TOMORROW());
    expect((await received())[0]).toMatchObject({ title: NOT_EXCUSED, body: `${dayText(today)}. If you have a question, please contact the school.`, data: { open: 'day', day: today } });
  });

  test('a changed decision takes the place of the old one, and the last one is the one that stands', async () => {
    await reports();
    await decides('waiting', 'not_excused');
    await decides('not_excused', 'excused'); // a slip that was undone in time
    later(2);
    await run();
    expect(await titlesOn(PHONES.mother)).toEqual([EXCUSED]);
    await decides('excused', 'not_excused');
    await run();
    expect(await titlesOn(PHONES.mother)).toHaveLength(1);
    later(2);
    await run();
    later(60);
    await run();
    const messages = (await received()).filter(({ to }) => to === PHONES.mother);
    expect(messages.map(({ title }) => title)).toEqual([EXCUSED, NOT_EXCUSED]);
    expect(new Set(messages.map(({ collapseId }) => collapseId)).size).toBe(1); // on the phone the second replaces the first
  });

  /** Something that someone does while the messages are on their way to Expo. */
  const meanwhile = (act: () => Promise<unknown>): PushService => {
    const push = expoPush({ address: FAKE });
    return {
      ...push,
      send: async (messages) => {
        const outcomes = await push.send(messages);
        await act();
        return outcomes;
      },
    };
  };

  test('changed while the old decision is being sent, the new one still goes out, and the old one never again', async () => {
    await reports();
    await decides('waiting', 'excused');
    later(2);
    await run(undefined, meanwhile(() => decides('excused', 'not_excused')));
    later(2);
    await run();
    later(60);
    await run();
    expect(await titlesOn(PHONES.mother)).toEqual([EXCUSED, NOT_EXCUSED]);
  });

  test('changed after the push service failed, only the new decision is sent', async () => {
    await reports();
    await decides('waiting', 'excused');
    later(2);
    await behave({ mode: 'busy' });
    await run();
    await behave({ mode: 'normal' });
    await decides('excused', 'not_excused');
    later(60);
    await run();
    expect(await titlesOn(PHONES.mother)).toEqual([NOT_EXCUSED]);
  });

  test('a phone that is off for a while is told when there is one again', async () => {
    await asServer(`/rest/v1/push_tokens?profile_id=eq.${MOTHER}`, 'DELETE');
    await reports();
    await decides('waiting', 'excused');
    later(2);
    await run();
    expect(await queue('&kind=eq.absence_decision')).toMatchObject([{ sent_at: null, last_error: 'no_phone' }]);
    await give(MOTHER, 'mother');
    later(10);
    await run();
    expect(await titlesOn(PHONES.mother)).toEqual([EXCUSED]);
  });

  test('taken back while its notice is being sent, an alert in the same request is still followed up', async () => {
    await as('kareem', () => mark(IBRAHIM, 'absent'));
    await give(PARENT_3, 'parent3');
    later(58);
    await reports();
    later(2);
    await behave({ receipts: { [PHONES.parent3]: 'DeviceNotRegistered' } });
    await run(undefined, meanwhile(() => as('parent01', () => takeBackAbsence(report(1)))));
    expect(await titlesOn(PHONES.admin)).toContain(REPORTED);
    expect((await queue(`&profile_id=eq.${PARENT_3}`))[0].last_error).toBeNull();
    later(16);
    await run();
    expect((await queue(`&profile_id=eq.${PARENT_3}`))[0].last_error).toBe('not_delivered'); // so staff call
  });

  test('the parent who reported it hears the decision, and not that the child is absent', async () => {
    await reports();
    await as('kareem', () => mark(YUSUF, 'absent'));
    await decides('waiting', 'not_excused');
    later(60);
    await run();
    expect([await titlesOn(PHONES.mother), await titlesOn(PHONES.father)]).toEqual([[NOT_EXCUSED], ['Yusuf Example is absent today']]);
  });
});

describe('an announcement', () => {
  const [CLASS_1, CLASS_2] = ['00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000202'];
  const FIRST = announcement(1);
  const ONE = 'New announcement';
  const asAdmin = async (act: () => Promise<unknown>) => {
    await signIn('admin@example.com');
    await act();
  };
  /** For everyone, unless it says for which classes. */
  const post = (n = 1, class_ids: string[] | null = null) => asAdmin(() => addAnnouncement(announcement(n), { text: `${WORDS} ${n}`, class_ids }));
  const change = (changes: { text?: string; class_ids?: string[] | null }, n = 1) => asAdmin(() => changeAnnouncement(announcement(n), changes));
  const gotIt = async () => (await received()).map(({ to }) => to).sort();
  const MOTHERS = [PHONES.mother];
  const CLASS_1S = [PHONES.mother, PHONES.father, PHONES.tablet].sort();
  const ALL = [...CLASS_1S, PHONES.kareem].sort();

  // The mother has Yusuf in class 1 and Safiya in class 2, the father only Yusuf, and Kareem has Idris in class 2.
  beforeEach(() => Promise.all([give(ADMIN, 'admin'), give(MOTHER, 'mother'), give(FATHER, 'father', 'father-tablet'), give(KAREEM, 'kareem')]));

  test('every parent hears once after two minutes, however many children they have, and a tap leads to it', async () => {
    await post();
    later(1.9);
    await run();
    expect(await received()).toEqual([]);
    later(0.2);
    await Promise.all([run(), run(), run(), run(), run()]); // five senders at once
    expect(await gotIt()).toEqual(ALL);
    for (const message of await received()) {
      expect(message).toMatchObject({ title: ONE, body: 'Open the app to read it.', priority: 'high' });
      expect(message.data).toEqual({ message: expect.any(Number), open: 'announcements' });
    }
    later(600);
    await run();
    expect(await received()).toHaveLength(ALL.length);
  });

  test('one for a class goes to its parents, and never to its teacher', async () => {
    await post(1, [CLASS_1]); // Kareem teaches it
    later(2);
    await run();
    expect(await gotIt()).toEqual(CLASS_1S);
  });

  test('three in a row are one message', async () => {
    await post(1);
    await post(2, [CLASS_2]);
    await post(3);
    later(2);
    await run();
    expect([await titlesOn(PHONES.mother), await titlesOn(PHONES.father), await titlesOn(PHONES.kareem)]).toEqual([['3 new announcements'], ['2 new announcements'], ['3 new announcements']]);
    expect((await queue()).filter(({ profile_id }) => profile_id === MOTHER).every(({ sent_at }) => sent_at !== null)).toBe(true);
  });

  test('sent again after a lost answer, before and after it went out, it is one announcement and one message', async () => {
    await asAdmin(() => Promise.all([1, 2, 3].map(() => addAnnouncement(FIRST, { text: `${WORDS} 1`, class_ids: null })))); // pressed three times
    await post();
    later(2);
    await run();
    await post();
    await asAdmin(() => addAnnouncement(FIRST, { text: `${WORDS} 1`, class_ids: null }, { text: `${WORDS}, corrected` })); // what the form does after a failed try
    later(600);
    await run();
    expect(await gotIt()).toEqual(ALL);
  });

  test('a corrected text sends nothing again, and the message opens the new one', async () => {
    await post();
    await change({ text: `${WORDS}, corrected` });
    later(2);
    await run();
    await change({ text: `${WORDS}, once more` });
    later(600);
    await run();
    expect(await gotIt()).toEqual(ALL);
    await signIn('parent01@example.com');
    expect((await getAnnouncements())[0]).toMatchObject({ id: FIRST, text: `${WORDS}, once more`, is_new: true });
  });

  test('changed to another class in time, only its parents hear', async () => {
    await post(1, [CLASS_1]);
    await change({ class_ids: [CLASS_2] });
    later(2);
    await run();
    expect(await gotIt()).toEqual([...MOTHERS, PHONES.kareem].sort());
  });

  test('changed to everyone afterwards, only those hear who had not', async () => {
    await post(1, [CLASS_2]);
    later(2);
    await run();
    await change({ class_ids: null });
    later(2);
    await run();
    later(600);
    await run();
    expect(await gotIt()).toEqual(ALL);
  });

  test('deleted in time, nobody hears', async () => {
    await post();
    await asAdmin(() => deleteAnnouncement(FIRST));
    later(600);
    await run();
    expect(await received()).toEqual([]);
    expect(await queue()).toEqual([]);
  });

  test('a parent who has read it in the app needs no message', async () => {
    await post();
    await signIn('parent01@example.com');
    await markRead(FIRST);
    later(2);
    await run();
    expect(await gotIt()).toEqual([PHONES.father, PHONES.tablet, PHONES.kareem].sort());
    expect((await queue(`&profile_id=eq.${MOTHER}`))[0]).toMatchObject({ sent_at: null, send_after: 'infinity' });
  });

  test('a parent who was unlinked, or whose child left or changed class, gets nothing', async () => {
    await post(1, [CLASS_1, CLASS_2]);
    await change({ class_ids: [CLASS_1] });
    sql(`delete from public.guardians where profile_id = '${FATHER}';
         update public.students set left_on = private.school_today() where id = '${YUSUF}';`);
    try {
      later(2);
      await run(); // the mother's other child is in class 2
      expect(await received()).toEqual([]);
    } finally {
      sql(`insert into public.guardians values ('${FATHER}', '${YUSUF}');
           update public.students set left_on = null where id = '${YUSUF}';`);
    }
  });

  /** Does something at a moment of the sender's work: before it asks the database who still gets it, and after the answer, or while Expo has the messages. */
  const when = (moment: 'asks' | 'sends', act: () => Promise<unknown>, afterwards?: () => Promise<unknown>) => {
    const push = expoPush({ address: FAKE });
    const once = async () => {
      if (!done) await ((done = true), act());
    };
    let done = false;
    const watched = new Proxy(server, {
      get: (target, name) =>
        name === 'rpc' && moment === 'asks'
          ? async (what: 'claim_due_messages', args: { p_limit: number }) => {
              if ((what as string) !== 'announcements_to_send') return target.rpc(what, args);
              await once();
              const answer = await target.rpc(what, args);
              await afterwards?.();
              return answer;
            }
          : Reflect.get(target, name),
    });
    return runSender({
      server: watched,
      now: new Date(),
      push: {
        ...push,
        send: async (messages) => {
          const outcomes = await push.send(messages);
          if (moment === 'sends') await once();
          return outcomes;
        },
      },
    });
  };
  const clean = { done: expect.anything(), failed: [] };

  test('deleted after the sender picked it up, but before it asks, nobody hears', async () => {
    await post();
    later(2);
    expect(await when('asks', () => asAdmin(() => deleteAnnouncement(FIRST)))).toEqual(clean);
    later(600);
    await run();
    expect(await received()).toEqual([]);
  });

  test('deleted while it is being sent, nothing breaks and nothing is sent again', async () => {
    await post();
    later(2);
    expect(await when('sends', () => asAdmin(() => deleteAnnouncement(FIRST)))).toEqual(clean);
    later(600);
    await run();
    expect(await gotIt()).toEqual(ALL);
    expect(jest.mocked(console.error)).not.toHaveBeenCalled();
  });

  test('another class while it is being sent: the first parents are not told twice, and the others are told', async () => {
    await post(1, [CLASS_1]);
    later(2);
    await when('sends', () => change({ class_ids: [CLASS_2] }));
    later(2);
    await run();
    later(600);
    await run();
    expect(await gotIt()).toEqual(ALL); // the mother once, although she is in both
  });

  test('a class taken out just as the sender asks, and put back, is told in the end', async () => {
    await post(1, [CLASS_1]);
    later(2);
    await when('asks', () => change({ class_ids: [CLASS_2] }));
    expect(await gotIt()).toEqual(MOTHERS); // her other child
    await change({ class_ids: [CLASS_1] });
    later(2);
    await run();
    expect(await gotIt()).toEqual(CLASS_1S);
  });

  test('put back at once, before the sender has put the message aside, it is told all the same', async () => {
    await post(1, [CLASS_1]);
    later(2);
    await when('asks', () => change({ class_ids: [CLASS_2] }), () => change({ class_ids: [CLASS_1] }));
    later(2);
    await run();
    expect(await gotIt()).toEqual(CLASS_1S);
  });

  test('a push service that fails is tried again, for those who still need it', async () => {
    await post();
    later(2);
    await behave({ mode: 'busy' });
    await run();
    await behave({ mode: 'normal' });
    await signIn('parent01@example.com');
    await markRead(FIRST);
    later(10);
    await run();
    expect(await gotIt()).toEqual([PHONES.father, PHONES.tablet, PHONES.kareem].sort());
  });

  test('an absence alert goes before an announcement', async () => {
    await post();
    await signIn('kareem@example.com');
    await mark(YUSUF, 'absent');
    later(60);
    await run();
    const titles = (await received()).map(({ title }) => title);
    expect(titles.lastIndexOf('Yusuf Example is absent today')).toBeLessThan(titles.indexOf(ONE));
  });

  test('nobody can see in the app who was told', async () => {
    await post();
    const seen = async () => (await supabase.from('messages').select('id')).data;
    expect(await seen()).toEqual([]); // the admin
    for (const who of ['parent01', 'kareem']) {
      await signIn(`${who}@example.com`);
      expect(await seen()).toEqual([]);
      expect((await supabase.rpc('announcements_to_send', { p_ids: [1] })).error?.code).toBe('42501');
    }
  });
});

describe('the daily record', () => {
  const FIVE = at('2027-01-06T22:00:00Z');
  beforeEach(() => Promise.all([change(settings), give(MOTHER, 'mother'), give(FATHER, 'father'), give(KAREEM, 'kareem'), give(ADMIN, 'admin')]));

  test('arrives once at the set time, for each child of each parent, in the words of the spec', async () => {
    await record(YUSUF, WEDNESDAY);
    await record(YUSUF, WEDNESDAY, { kind: 'sabaq_para', juz: 5, page_from: 82, page_to: 89, result: 'mistakes' });
    await record(YUSUF, WEDNESDAY, { kind: 'dhor', juz: 2, quarters: [1, 2], result: 'fail', note: 'Please listen to it at home tonight.' });
    await record(YUSUF, WEDNESDAY, { kind: 'dhor', slot: 2, juz: 3, quarters: [1, 2, 3, 4] });
    await record(SAFIYA, WEDNESDAY, { recorded_by: MARYAM, note: 'Lovely.' });
    await record(IDRIS, WEDNESDAY, { recorded_by: MARYAM });
    await run(at('2027-01-06T21:59:59Z'));
    expect(await received()).toEqual([]);

    expect((await run(FIVE)).done).toMatchObject({ queued: 4, sent: 4 });
    for (const minute of [1, 2, 60, 6 * 60]) await run(new Date(FIVE.getTime() + minute * 60_000));
    const messages = await received();
    expect(messages).toHaveLength(4); // Yusuf twice, Safiya, Idris. The admin gets none.
    expect((await titlesOn(PHONES.mother)).sort()).toEqual(['Safiya Example, Wednesday 6 January', 'Yusuf Example, Wednesday 6 January']);
    expect(await titlesOn(PHONES.father)).toEqual(['Yusuf Example, Wednesday 6 January']);
    expect(await titlesOn(PHONES.kareem)).toEqual(['Idris Example, Wednesday 6 January']);
    const yusuf = messages.find(({ to }) => to === PHONES.father);
    expect(yusuf?.body.split('\n')).toEqual([
      'Sabaq: An-Nisa 75 to 76. Good',
      'Sabaq para: Juz 5, pages 82 to 89. Passed with mistakes',
      'Dhor 1: First half of Juz 2. To repeat',
      'Dhor 2: Juz 3. Good',
      'Ustadh Kareem: Please listen to it at home tonight.',
    ]);
    expect(yusuf?.data).toMatchObject({ open: 'day', child: YUSUF, day: WEDNESDAY });
    for (const { body } of messages) expect([...insideOf(body)]).not.toContain(COUNT);
  });

  test('waits until nothing has changed for 15 minutes, and then holds everything', async () => {
    await record(YUSUF, WEDNESDAY);
    await record(SAFIYA, WEDNESDAY, { recorded_by: MARYAM });
    await record(YUSUF, WEDNESDAY, { kind: 'dhor', juz: 30, quarters: [1], updated_at: '2027-01-06T21:58:00Z' });
    await run(FIVE);
    expect(await titlesOn(PHONES.mother)).toEqual(['Safiya Example, Wednesday 6 January']); // she is not held up
    await run(at('2027-01-06T22:12:59Z'));
    expect(await received()).toHaveLength(1);
    await run(at('2027-01-06T22:13:00Z'));
    expect((await received()).find(({ to }) => to === PHONES.father)?.body).toBe('Sabaq: An-Nisa 75 to 76. Good\nDhor: 1st quarter of Juz 30. Good');
  });

  test('a correction or another lesson afterwards sends no second message', async () => {
    const id = await record(YUSUF, WEDNESDAY);
    await run(FIVE);
    await asServer(`/rest/v1/recitations?id=eq.${id}`, 'PATCH', { result: 'fail', updated_at: '2027-01-06T22:30:00Z' });
    await record(YUSUF, WEDNESDAY, { kind: 'dhor', juz: 30, quarters: [1], updated_at: '2027-01-06T22:30:00Z' });
    await run(at('2027-01-06T23:30:00Z'));
    expect(await titlesOn(PHONES.father)).toHaveLength(1);
  });

  test('nothing recorded, nothing sent, also when the student was there', async () => {
    await asServer('/rest/v1/attendance', 'POST', { student_id: YUSUF, day: WEDNESDAY, status: 'present' });
    expect((await run(FIVE)).done).toMatchObject({ queued: 0, sent: 0 });
    expect(await received()).toEqual([]);
  });

  test('a day off school sends nothing, and a day that is one does', async () => {
    await record(YUSUF, '2027-01-08'); // a Friday
    await run(at('2027-01-08T22:00:00Z'));
    expect(await received()).toEqual([]);
    await change({ school_days: [5] });
    await run(at('2027-01-08T22:00:00Z'));
    expect(await titlesOn(PHONES.father)).toEqual(['Yusuf Example, Friday 8 January']);
  });

  test.each([
    ['go forward', '2027-03-14', '17:00', '2027-03-14T20:59:59Z', '2027-03-14T21:00:00Z', 'Sunday 14 March'],
    ['go back', '2027-11-07', '17:00', '2027-11-07T21:59:59Z', '2027-11-07T22:00:00Z', 'Sunday 7 November'],
    ['go forward, at a time that does not exist', '2027-03-14', '02:30', '2027-03-14T06:59:59Z', '2027-03-14T07:00:00Z', 'Sunday 14 March'],
    ['go back, at a time that comes twice', '2027-11-07', '01:30', '2027-11-07T05:29:59Z', '2027-11-07T05:30:00Z', 'Sunday 7 November'],
  ])('on the day the clocks %s, it arrives once and on time', async (_, day, daily_message_at, before, due, name) => {
    await change({ school_days: [7], daily_message_at });
    await record(YUSUF, day, { updated_at: `${day}T04:00:00Z` });
    await run(at(before));
    expect(await received()).toEqual([]);
    for (let hour = 0; hour < 3; hour++) await run(new Date(at(due).getTime() + hour * 3_600_000));
    expect(await titlesOn(PHONES.father)).toEqual([`Yusuf Example, ${name}`]);
  });

  test('a lesson recorded on a day the student was marked absent is still sent', async () => {
    await asServer('/rest/v1/attendance', 'POST', { student_id: YUSUF, day: WEDNESDAY, status: 'absent' });
    await record(YUSUF, WEDNESDAY);
    await run(FIVE);
    expect(await titlesOn(PHONES.father)).toEqual(['Yusuf Example, Wednesday 6 January']);
  });

  test('five long notes in Arabic letters are cut to what a phone takes', async () => {
    const note = 'سبحان الله '.repeat(45);
    for (const slot of [1, 2, 3, 4]) await record(YUSUF, WEDNESDAY, { kind: 'dhor', slot, juz: slot, quarters: [1], note });
    await record(YUSUF, WEDNESDAY, { note });
    await run(FIVE);
    const [message] = (await received()).filter(({ to }) => to === PHONES.father);
    expect(message.body).toMatch(/Open the app to read the rest\.$/);
  });
});

describe('what the app does itself', () => {
  test('a phone is put on the list, moves to whoever signs in on it, and is taken off again', async () => {
    await signIn('parent01@example.com');
    await savePhone(PHONES.mother);
    await savePhone(PHONES.mother);
    expect(await phonesOf(MOTHER)).toEqual([PHONES.mother]);
    await signIn('parent02@example.com');
    await deletePhone(PHONES.mother); // not theirs, so nothing happens
    expect(await phonesOf(MOTHER)).toEqual([PHONES.mother]);
    await savePhone(PHONES.mother);
    expect([await phonesOf(MOTHER), await phonesOf(FATHER)]).toEqual([[], [PHONES.mother]]);
    await deletePhone(PHONES.mother);
    expect(await phonesOf(FATHER)).toEqual([]);
  });

  test('a teacher who gets no messages can still take over a phone and take it off the list', async () => {
    await signIn('parent01@example.com');
    await savePhone(PHONES.mother);
    await signIn('maryam@example.com');
    await savePhone(PHONES.mother);
    await deletePhone(PHONES.mother);
    expect(await phonesOf(MOTHER)).toEqual([]);
  });

  test('Manage shows who gets messages, and no longer does once the phone is gone', async () => {
    await signIn('admin@example.com');
    const on = async () => (await getEveryone()).people.filter(({ messages_on }) => messages_on).map(({ id }) => id);
    await give(FATHER, 'father');
    expect(await on()).toEqual([FATHER]);
    await mark(YUSUF, 'absent');
    later(60);
    await behave({ tickets: { [PHONES.father]: 'DeviceNotRegistered' } });
    await run();
    expect(await on()).toEqual([]);
  });

  test('an absent student’s row says how it went, step by step, to staff only', async () => {
    const CLASS_1 = '00000000-0000-4000-8000-000000000201';
    const see = async () =>
      Object.fromEntries((await getStudents([CLASS_1], today, 'America/New_York')).filter(({ attendance }) => attendance !== null).map(({ id, alert }) => [id, alert]));
    await signIn('kareem@example.com');
    await give(MOTHER, 'mother');
    sql(`delete from public.guardians where student_id = '${IBRAHIM}'`);
    try {
      await saveAttendance(today, { assumedPresent: [], assumedAway: [], marked: [{ id: YUSUF, status: 'absent' }, { id: AISHA, status: 'absent' }, { id: IBRAHIM, status: 'absent' }] });
      const told = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
      const [{ send_after }] = await queue(`&student_id=eq.${YUSUF}&kind=eq.absence`);
      const waiting = { state: 'waiting', at: told.format(new Date(send_after)).replace(/\s?[AP]M$/, '') };
      expect(await see()).toEqual({ [YUSUF]: waiting, [AISHA]: waiting, [IBRAHIM]: { state: 'nobody' } });
      later(60);
      await behave({ receipts: { [PHONES.mother]: 'DeviceNotRegistered' } });
      await run();
      expect(await see()).toEqual({ [YUSUF]: { state: 'told' }, [AISHA]: { state: 'not_reached' }, [IBRAHIM]: { state: 'nobody' } });
      later(16);
      await run();
      expect((await see())[YUSUF]).toEqual({ state: 'not_reached' }); // the app was deleted from that phone
      await mark(YUSUF, 'excused');
      expect((await see())[YUSUF]).toBeNull();

      await signIn('parent01@example.com');
      expect((await supabase.from('messages').select('id')).data).toEqual([]);
      expect((await supabase.from('push_tickets').select('id')).error?.code).toBe('42501');
    } finally {
      sql(`insert into public.guardians values ('${PARENT_3}', '${IBRAHIM}')`);
    }
  });
});

describe('many at once', () => {
  test('two senders at the same moment send everything once', async () => {
    await Promise.all([change(settings), give(MOTHER, 'mother'), give(FATHER, 'father'), give(KAREEM, 'kareem')]);
    for (const id of [YUSUF, SAFIYA, IDRIS]) await record(id, WEDNESDAY);
    const now = at('2027-01-06T22:00:00Z');
    await Promise.all([run(now), run(now), run(now)]);
    expect(await received()).toHaveLength(4);
  });

  test('1,100 messages to 100 phones in each request: all arrive once, and their tickets are settled', async () => {
    await give(MOTHER, 'mother');
    sql(`insert into public.messages (profile_id, student_id, day, kind, title, body)
         select '${MOTHER}', '${YUSUF}', '2030-01-01'::date + n, 'daily_record', 'Test', 'Test' from generate_series(1, 1100) n`);
    const result = await run();
    expect(result).toEqual({ done: { queued: 0, sent: 1100, settled: 0 }, failed: [] });
    expect((await sends()).map(({ size }) => size)).toEqual(Array(11).fill(100));
    expect(sql(`select count(*) from public.messages where sent_at is null`)).toBe('0');
    later(16);
    expect((await run()).done.settled).toBe(1100);
    expect(sql(`select count(*) from public.push_tickets`)).toBe('0');
  });

  test('absence alerts go before daily records', async () => {
    await signIn('kareem@example.com');
    await give(MOTHER, 'mother');
    sql(`insert into public.messages (profile_id, student_id, day, kind, title, body, send_after)
         select '${MOTHER}', '${YUSUF}', '2030-01-01'::date + n, 'daily_record', 'Test', 'Test', now() - interval '1 day' from generate_series(1, 150) n`);
    await mark(YUSUF, 'absent');
    later(60);
    await run();
    expect((await received())[0].title).toBe('Yusuf Example is absent today');
  });
});

describe('the Edge Function and its schedule', () => {
  const call = (apikey?: string) => realFetch(`${url}/functions/v1/send-messages`, { method: 'POST', headers: apikey ? { apikey } : {} });

  test('nobody can start it with the app’s own key or a login', async () => {
    await signIn('admin@example.com');
    expect([(await call()).status, (await call(process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)).status]).toEqual([401, 401]);
    expect((await fake<FakeState>('GET')).requests).toEqual([]);
  });

  test('on this computer it is set to the stand-in, and that is where its messages arrive', async () => {
    const env = runProgram('docker', ['exec', 'supabase_edge_runtime_controlpad', 'printenv', 'PUSH_SERVICE_URL']);
    expect(env).toBe('http://host.docker.internal:18330');
    await signIn('kareem@example.com');
    await Promise.all([give(ADMIN, 'admin'), give(MOTHER, 'mother')]);
    await mark(YUSUF, 'absent');
    later(60);
    const response = await call(secret);
    expect([response.status, await response.json()]).toMatchObject([200, { done: { sent: 2 }, failed: [] }]);
    expect((await received()).map(({ title }) => title).sort()).toEqual(['Yusuf Example is absent today', 'Yusuf Example is marked absent']);
  });

  test('the schedule in the database starts it, once the address and the key are in Vault', async () => {
    const job = `(select jobid from cron.job where jobname = 'send-messages')`;
    const had = sql(`select count(*) from vault.secrets where name in ('project_url', 'cron_key')`);
    await signIn('kareem@example.com');
    await give(ADMIN, 'admin');
    await mark(YUSUF, 'absent');
    later(2);
    if (had === '0') sql(`select vault.create_secret('http://kong:8000', 'project_url'); select vault.create_secret('${secret}', 'cron_key')`);
    sql(`select cron.alter_job(${job}, schedule := '1 seconds')`); // every minute would be a long test
    try {
      for (let tries = 0; tries < 60 && (await received()).length === 0; tries++) await new Promise((resolve) => setTimeout(resolve, 250));
      expect(await titlesOn(PHONES.admin)).toEqual(['Yusuf Example is marked absent']);
    } finally {
      sql(`select cron.alter_job(${job}, schedule := '* * * * *')`);
      if (had === '0') sql(`delete from vault.secrets where name in ('project_url', 'cron_key')`);
    }
  });
});

describe('what is kept', () => {
  const LEAVER = phone('leaver');
  let leaver: string;
  const alerts = (how_many: number, profile_id: string) =>
    sql(`insert into public.messages (profile_id, student_id, day, kind, title, body)
         select '${profile_id}', '${YUSUF}', '2030-01-01'::date + n, 'daily_record', 'Made-up title', 'Made-up words' from generate_series(1, ${how_many}) n`);

  beforeEach(async () => {
    await signIn('admin@example.com');
    leaver = await addPerson({ details: { full_name: 'Leaver New', email: 'new-leaver@example.com', phone: null }, staff: null, child_ids: [YUSUF] });
  });
  afterEach(async () => {
    sql(`delete from auth.users where email = 'new-leaver@example.com'`);
  });
  const leave = async () => {
    await signIn('new-leaver@example.com');
    await deleteMyAccount();
  };
  const isRemoved = async () => {
    await signIn('admin@example.com');
    await removePerson(leaver);
  };
  /** Expo's service, with something that happens when the sender is at the first request: just before it, or just after. */
  const atFirst = (moment: 'before' | 'after', act: () => Promise<unknown>): PushService => {
    const push = expoPush({ address: FAKE });
    let first = true;
    return {
      ...push,
      send: async (messages) => {
        const isFirst = first;
        first = false;
        if (isFirst && moment === 'before') await act();
        const outcomes = await push.send(messages);
        if (isFirst && moment === 'after') await act();
        return outcomes;
      },
    };
  };

  test('a phone’s address is in one table only, also after messages went out to it', async () => {
    await signIn('new-leaver@example.com');
    await savePhone(LEAVER);
    alerts(3, leaver);
    await run();
    expect(await titlesOn(LEAVER)).toHaveLength(3);
    expect(await asServer('/rest/v1/push_tickets')).toHaveLength(3);
    expect(tablesWith('PushToken')).toBe('public.push_tokens');
    await deletePhone(LEAVER); // signs out: the tickets are still needed to see what became of the messages
    expect(tablesWith('PushToken')).toBe('');
    expect(await asServer('/rest/v1/push_tickets')).toHaveLength(3);
  });

  test.each([
    ['who deletes their own account, and presses twice', async () => (await leave(), await deleteMyAccount())],
    ['whom an admin removes, and presses twice', async () => (await isRemoved(), await removePerson(leaver))],
  ])('nothing is left of someone %s', async (_, goes) => {
    await give(MOTHER, 'leaver'); // the phone was someone else's first, and a ticket of theirs is still open
    alerts(1, MOTHER);
    await run();
    await signIn('new-leaver@example.com');
    await savePhone(LEAVER);
    alerts(2, leaver);
    await run();
    alerts(2, KAREEM); // stays
    sql(`insert into public.messages (profile_id, student_id, day, kind, title, body) values ('${leaver}', '${YUSUF}', '2031-01-01', 'daily_record', 'Still waiting', 'Still waiting')`);
    expect(tablesWith('PushToken')).toBe('public.push_tokens');

    await goes();
    expect(tablesWith('PushToken')).toBe('');
    expect(tablesWith('Still waiting')).toBe('');
    expect(await queue(`&profile_id=eq.${leaver}`)).toEqual([]);
    expect(await asServer<{ profile_id: string }[]>('/rest/v1/push_tickets?select=profile_id')).toEqual([{ profile_id: MOTHER }]);
    // And the other person's message is still settled.
    await behave({ receipts: { [LEAVER]: 'DeviceNotRegistered' } });
    later(16);
    expect(await run()).toMatchObject({ done: { settled: 1 }, failed: [] });
    expect((await queue(`&profile_id=eq.${MOTHER}`))[0].last_error).toBe('not_delivered');
  });

  describe.each([
    ['deletes their account', leave],
    ['is removed by an admin', isRemoved],
    ['signs out', async () => (await signIn('new-leaver@example.com'), await deletePhone(LEAVER))],
    ['hands the phone to someone else', async () => (await signIn('maryam@example.com'), await savePhone(LEAVER))],
  ])('someone who %s while a long run is under way', (_, goes) => {
    test.each(['before', 'after'] as const)('gets nothing from the next request on (%s Expo has the first)', async (moment) => {
      await Promise.all([give(leaver, 'leaver'), give(FATHER, 'father')]);
      alerts(150, leaver);
      alerts(150, FATHER);
      expect((await run(undefined, atFirst(moment, goes))).failed).toEqual([]);
      later(600);
      await run();
      expect(await titlesOn(LEAVER)).toHaveLength(100); // the request that was already on its way
      expect(await titlesOn(PHONES.father)).toHaveLength(150); // nobody else misses anything
      expect(jest.mocked(console.error)).not.toHaveBeenCalled();
    });
  });

  test('five senders and the clean-up at once: everything arrives once, and only what is old goes', async () => {
    await Promise.all([give(MOTHER, 'mother'), give(FATHER, 'father')]);
    sql(`insert into public.messages (profile_id, student_id, day, kind, title, body, sent_at, attempts, changed_at)
         select '${MOTHER}', '${YUSUF}', '2010-01-01'::date + n, 'daily_record', 'Old', 'Old', '2020-01-01', 1, '2020-01-01' from generate_series(1, 5000) n`);
    alerts(400, MOTHER);
    alerts(400, FATHER);
    const job = `(select jobid from cron.job where jobname = 'forget-old-messages')`;
    sql(`select cron.alter_job(${job}, schedule := '1 seconds')`);
    try {
      const results = await Promise.all([1, 2, 3, 4, 5].map(() => run()));
      expect(results.flatMap(({ failed }) => failed)).toEqual([]);
      for (let tries = 0; tries < 60 && sql(`select count(*) from public.messages where title = 'Old'`) !== '0'; tries++) await new Promise((resolve) => setTimeout(resolve, 250));
    } finally {
      sql(`select cron.alter_job(${job}, schedule := '23 * * * *')`);
    }
    expect(sql(`select count(*) from public.messages where title = 'Old'`)).toBe('0');
    expect((await sends()).reduce((sum, { size }) => sum + size, 0)).toBe(800); // the stand-in remembers the last 500 itself
    expect(sql(`select count(*) from public.messages where sent_at is not null`)).toBe('800');
  }, 30_000);

  test('a clean-up that stopped is in the sender’s answer and its log, and holds nothing up', async () => {
    await give(MOTHER, 'mother');
    alerts(1, MOTHER);
    sql(`update private.clean_up set finished_at = now() - interval '25 hours'`);
    expect(await run()).toEqual({ done: { queued: 0, sent: 1, settled: 0 }, failed: ['clean_up'] });
    expect(jest.mocked(console.error).mock.calls).toEqual([['send-messages: clean_up:', 'late']]);
    sql(`select private.forget_old_messages()`);
    expect((await run()).failed).toEqual([]);
  });
});

test('no part of the server wrote a phone’s address or the words of a message in its log', () => {
  const written = logs();
  expect(written).toContain('/rest/v1/rpc/remove_push_token'); // it is the right log
  expect(['PushToken', 'is absent today', 'Made-up words'].filter((words) => written.includes(words))).toEqual([]);
});
