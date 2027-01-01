// The texts of section 23, on the running local stack with the made-up school: `npm run texts:test`. Nothing here can
// reach Twilio. The stand-in for it (scripts/fake-twilio.mjs) receives what would have gone to phones, and the one for
// Expo's push service what the app would have shown. Twilio's side of a reply is played here, signature and all.
//
// Texts go between 8 am and 8 pm, and these checks run at any hour. So the school is put where it is noon now.
import { createClient } from '@supabase/supabase-js';

import { confirmAgain, getTexts, recordAgreement } from '@/features/texting/api';
import { schoolToday } from '@/lib/dates';
import type { Database } from '@/types/database';

import { expoPush } from '../functions/send-messages/push';
import { runSender } from '../functions/send-messages/run';
import { sendTexts } from '../functions/send-texts/run';
import { twilio } from '../functions/send-texts/twilio';
import { signatureOf } from '../functions/text-replies/signature';
import { asServer, COUNT, signIn, startWatching, stopWatching, student } from './live';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const secret = process.env.LOCAL_SECRET_KEY ?? '';
const publicKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const { realFetch, runProgram, startScript } = globalThis as unknown as {
  realFetch: typeof fetch;
  runProgram: (name: string, args: string[], input?: string) => string;
  startScript: (path: string) => () => void;
};

const PUSH = 'http://127.0.0.1:18330';
const TWILIO = 'http://127.0.0.1:18331';
const REPLIES = 'http://127.0.0.1:54321/functions/v1/text-replies'; // as in supabase/functions/.env
const TOKEN = 'made-up-token';
const SCHOOL = 'Made-up Quran School';
const person = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;
const agreement = (n: number) => `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
const number = (n: number) => `+141355501${String(n).padStart(2, '0')}`;
const NEW = 'bbbbbbbb-0000-4000-8000-000000000001';
const YUSUF = student(1); // the child of parents 1 and 2, who both agreed, as did parent 3
const IBRAHIM = student(3);

const noon = 12 - new Date().getUTCHours();
const ZONE = noon === 0 ? 'Etc/GMT' : `Etc/GMT${noon > 0 ? '-' : '+'}${Math.abs(noon)}`; // these names count the other way
const today = schoolToday(ZONE);

// The stand-ins -----------------------------------------------------------------------------------

type Text = { sid: string; to: string; body: string; callback: string; valid: number };
type Behaviour = { mode?: string; list?: string; errors?: Record<string, number> };
const fake = async <T>(address: string, method: string, body?: object) =>
  (await (await realFetch(`${address}/test`, { method, body: body && JSON.stringify(body) })).json()) as T;
const behave = (behaviour: Behaviour) => fake(TWILIO, 'PATCH', behaviour);
const requests = async () => (await fake<{ requests: { method: string; path: string; authorization: string }[] }>(TWILIO, 'GET')).requests;
/** Everything that reached a phone as a text, oldest first. */
const texts = async () => (await fake<{ texts: Text[] }>(TWILIO, 'GET')).texts.reverse();
const textsTo = async (n: number) => (await texts()).filter(({ to }) => to === number(n)).map(({ body }) => body);
const pushed = async () => (await fake<{ messages: { to: string }[] }>(PUSH, 'GET')).messages.map(({ to }) => to);

// The school --------------------------------------------------------------------------------------

const sql = (command: string) => runProgram('docker', ['exec', '-i', 'supabase_db_controlpad', 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1'], command);
const began = new Date().toISOString();
const logs = () =>
  ['kong', 'rest', 'auth', 'db', 'edge_runtime'].map((part) => runProgram('sh', ['-c', `docker logs --since ${began} supabase_${part}_controlpad 2>&1`])).join('\n');

const switchOn = (more = '') => sql(`update private.texting set is_on = true, contact = 'office@example.com'${more}`);
const switchOff = () => sql(`update private.texting set is_on = false, day_record = false, contact = null`);
const mark = (child: string, status: string) => asServer('/rest/v1/attendance', 'POST', { student_id: child, day: today, status, marked_by: null });
/** Makes everything that waits this much older. */
const later = (minutes: number) =>
  sql(`update public.messages set send_after = send_after - interval '${minutes} minutes' where send_after <> 'infinity';
       update public.push_tickets set created_at = created_at - interval '${minutes} minutes';
       update public.texts set send_after = send_after - interval '${minutes} minutes' where send_after <> 'infinity';`);
/** One app on a phone, as if it had been there for an hour. */
const giveApp = (n: number) => asServer('/rest/v1/push_tokens', 'POST', { token: `ExponentPushToken[${n}]`, profile_id: person(n), updated_at: new Date(Date.now() - 3_600_000).toISOString() });

type Row = { id: number; kind: string; attempts: number; sent_at: string | null; sid: string | null; last_error: string | null; send_after: string };
const queue = () => asServer<Row[]>('/rest/v1/texts?order=id');
type Message = { profile_id: string; kind: string; sent_at: string | null; last_error: string | null; send_after: string };
const messages = () => asServer<Message[]>('/rest/v1/messages?kind=eq.absence&order=id');

// The senders -------------------------------------------------------------------------------------

const server = createClient<Database>(url, secret, { auth: { persistSession: false } });
const sendMessages = () => runSender({ server, push: expoPush({ address: PUSH, waitMs: 1500 }), now: new Date() });
const service = () => twilio({ address: TWILIO, account: 'made-up-account', key: 'made-up-key', secret: 'made-up-secret', service: 'made-up-service', repliesUrl: REPLIES }, 1500);
const run = (until = Date.now() + 20_000) => sendTexts({ server, service: service(), until });
const callFunction = (name: string, key?: string) => realFetch(`${url}/functions/v1/${name}`, { method: 'POST', headers: key ? { apikey: key } : {} });

/** What Twilio does when somebody replies, or when it knows what became of a text. */
async function fromTwilio(fields: Record<string, string>, { query = '', sign = `${REPLIES}${query}`, signature }: { query?: string; sign?: string; signature?: string | null } = {}) {
  const body = new URLSearchParams(fields);
  const right = signature === undefined ? await signatureOf(TOKEN, sign, body) : signature;
  const response = await realFetch(`${url}/functions/v1/text-replies${query}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...(right !== null && { 'x-twilio-signature': right }) },
    body: body.toString(),
  });
  return { status: response.status, body: await response.text() };
}
const reply = (n: number, Body: string, more: Record<string, string> = {}) => fromTwilio({ From: number(n), To: '+14135550199', Body, MessageSid: 'SM-reply', ...more });
const NO_WORDS = { status: 200, body: '<?xml version="1.0" encoding="UTF-8"?><Response></Response>' };
const agreementOf = async (n: number) => (await asServer<{ ended_by: string | null }[]>(`/rest/v1/text_agreements?id=eq.${agreement(n)}`))[0].ended_by;

/** Yusuf is absent, and his parents hear of it: the father in the app, the mother has none. */
async function absenceOfYusuf() {
  await giveApp(2);
  await mark(YUSUF, 'absent');
  later(60);
  await sendMessages();
}
const ABSENCE = `${SCHOOL}: Yusuf Example is absent today. If you think this is a mistake, please contact the school. Reply STOP to opt out.`;

let stops: (() => void)[];
let settings: Record<string, unknown>;
const change = (to: Record<string, unknown>) => asServer('/rest/v1/school_settings?id=eq.true', 'PATCH', to);
const clear = () =>
  sql(`delete from public.text_agreements where id::text like 'bbbbbbbb%';
       delete from public.texts;
       delete from public.text_stops;
       update public.text_agreements set ended_at = null, ended_by = null, confirmed_at = coalesce(confirmed_at, now());
       delete from public.attendance where day >= '${today}';
       delete from public.recitations where day >= '${today}';
       delete from public.messages;
       delete from public.push_tickets;
       delete from public.push_tokens;`);

beforeAll(async () => {
  stops = ['scripts/fake-push.mjs', 'scripts/fake-twilio.mjs'].map(startScript);
  for (const address of [PUSH, TWILIO]) {
    for (let tries = 0; !(await fake(address, 'GET').catch(() => null)); tries++) {
      if (tries === 40) throw new Error(`The stand-in at ${address} did not start.`);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  await startWatching(); // gives every mistake count a number that is easy to spot
  globalThis.fetch = realFetch;
  [settings] = await asServer<Record<string, unknown>[]>('/rest/v1/school_settings');
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterAll(async () => {
  await stopWatching();
  for (const stop of stops) stop();
});
beforeEach(async () => {
  jest.mocked(console.error).mockClear();
  clear();
  await Promise.all([fake(PUSH, 'PUT', {}), fake(TWILIO, 'PUT', {}), change({ time_zone: ZONE, school_days: [] })]);
});
afterEach(async () => {
  const sent = await texts();
  switchOff();
  clear();
  await change(settings);
  // Whatever the test was about: every text names the school, and holds no mistake count and nobody else's child.
  const links = await asServer<{ profile_id: string; student_id: string }[]>('/rest/v1/guardians');
  const students = await asServer<{ id: string; full_name: string }[]>('/rest/v1/students?select=id,full_name');
  for (const { to, body } of sent) {
    expect(body.startsWith(`${SCHOOL}: `)).toBe(true);
    expect(body).not.toContain(String(COUNT));
    const owner = person(Number(to.slice(-2)));
    const own = links.filter(({ profile_id }) => profile_id === owner).map(({ student_id }) => student_id);
    for (const { full_name } of students.filter(({ id }) => !own.includes(id))) expect(body).not.toContain(full_name);
  }
  const log = JSON.stringify(jest.mocked(console.error).mock.calls);
  for (const { full_name } of students) expect(log).not.toContain(full_name);
  expect(log).not.toContain('41355501');
});

describe('while it is switched off, as it is now', () => {
  test('an absence goes to the app as before, and nobody asks Twilio for anything', async () => {
    await absenceOfYusuf();
    expect(await queue()).toEqual([]);
    expect(await pushed()).toEqual(['ExponentPushToken[2]']);
    expect((await messages()).find(({ profile_id }) => profile_id === person(1))).toMatchObject({ sent_at: null, last_error: 'no_phone' });
    expect(await run()).toEqual({ sent: 0, failed: [] });
    expect((await callFunction('send-texts', secret)).status).toBe(200);
    expect(await requests()).toEqual([]);
  });

  test('also what waits since it was on does not go', async () => {
    switchOn();
    await absenceOfYusuf();
    expect(await queue()).toHaveLength(1);
    switchOff();
    expect(await run()).toEqual({ sent: 0, failed: [] });
    expect(await (await callFunction('send-texts', secret)).json()).toEqual({ sent: 0, failed: [] });
    expect(await requests()).toEqual([]);
  });

  test('the test site never texts, even if somebody switches it on there', async () => {
    switchOn();
    await absenceOfYusuf();
    sql('create schema test_site');
    try {
      expect(await run()).toEqual({ sent: 0, failed: [] });
      expect(await requests()).toEqual([]);
    } finally {
      sql('drop schema test_site');
    }
  });

  test('the real functions on this computer know the stand-in and no other address', () => {
    const env = runProgram('docker', ['exec', 'supabase_edge_runtime_controlpad', 'printenv', 'TEXT_SERVICE_URL']);
    expect(env).toBe('http://host.docker.internal:18331');
  });
});

describe('an absence', () => {
  beforeEach(() => void switchOn());

  test('goes as a text only to the parent whom the app cannot reach, once, and staff see that they were told', async () => {
    await absenceOfYusuf();
    expect(await run()).toEqual({ sent: 1, failed: [] });
    expect(await texts()).toMatchObject([{ to: number(1), body: ABSENCE, valid: 14_400 }]);
    expect(await pushed()).toEqual(['ExponentPushToken[2]']);
    expect((await messages()).every(({ sent_at, last_error }) => sent_at !== null && last_error === null)).toBe(true);

    later(120);
    await sendMessages();
    await run();
    expect([(await texts()).length, (await pushed()).length]).toEqual([1, 1]);
  });

  test('a push that did not arrive is followed by a text', async () => {
    await giveApp(1);
    await fake(PUSH, 'PATCH', { receipts: { 'ExponentPushToken[1]': 'MessageRateExceeded' } });
    await mark(YUSUF, 'absent');
    later(60);
    await sendMessages();
    expect((await queue()).map(({ kind }) => kind)).toEqual(['absence']); // parent 2, who has no app in this test
    later(20);
    await sendMessages(); // hears now that the push did not arrive
    await run();
    expect(await textsTo(1)).toEqual([ABSENCE]);
    expect(await textsTo(2)).toEqual([ABSENCE]);
  });

  test('without an agreement there is no text, and after it ended there is none either', async () => {
    await mark(student(4), 'absent'); // their parent never agreed
    await mark(IBRAHIM, 'absent');
    later(60);
    await sendMessages();
    sql(`update public.text_agreements set ended_at = now(), ended_by = 'school' where id = '${agreement(3)}'`);
    await run();
    expect(await texts()).toEqual([]);
  });

  test('corrected before it goes there is none, and corrected afterwards it is taken back', async () => {
    await mark(IBRAHIM, 'absent');
    later(60);
    await sendMessages();
    await mark(IBRAHIM, 'present');
    await run();
    expect(await texts()).toEqual([]);

    await absenceOfYusuf();
    await run();
    await mark(YUSUF, 'late');
    later(60);
    await sendMessages();
    await run();
    expect(await textsTo(1)).toEqual([ABSENCE, expect.stringMatching(/^Made-up Quran School: Yusuf Example .*late/)]);
  });
});

describe('an agreement', () => {
  beforeEach(() => void switchOn());

  test('is confirmed once, and nothing else goes before that', async () => {
    await signIn('admin@example.com');
    const record = () => recordAgreement(NEW, person(5), number(5), { agreed_on: today, how: 'later_form', wording: 'Made-up 1' });
    await record();
    await record(); // the same press of Save, sent again
    const [{ student_id }] = await asServer<{ student_id: string }[]>(`/rest/v1/guardians?profile_id=eq.${person(5)}`);
    await mark(student_id, 'absent');
    sql(`update public.messages set send_after = now() - interval '1 minute' where kind = 'absence'`);
    await sendMessages();
    await run();
    expect(await texts()).toEqual([]); // for two minutes it can still be taken back

    later(2);
    await run();
    expect(await textsTo(5)).toEqual([expect.stringMatching(/^Made-up Quran School: You're signed up for texts .* STOP to cancel\.$/)]);
    await run();
    await run();
    expect(await textsTo(5)).toEqual([expect.stringMatching(/signed up/), expect.stringMatching(/is absent today/)]);
  });
});

describe('a text to confirm that cannot be sent', () => {
  const seen = async () => (await getTexts(person(5))).agreement?.confirmation;
  /** Twilio fails for hours, until the sender gives up. */
  const giveUp = async (behaviour: Behaviour) => {
    switchOn();
    await signIn('admin@example.com');
    await recordAgreement(NEW, person(5), number(5), { agreed_on: today, how: 'later_form', wording: 'Made-up 1' });
    await behave(behaviour);
    for (let tries = 0; tries < 6; tries++) {
      expect(await seen()).toBe('waiting');
      later(7 * 60); // longer than any wait
      if ((await seen()) === 'not_sent') break;
      await run();
    }
    expect(await seen()).toBe('not_sent');
    expect((await queue())[0].attempts).toBe(5);
  };

  test('says so after five tries, and an admin has it sent again', async () => {
    await giveUp({ mode: 'busy' });
    await behave({ mode: 'normal' });
    await run();
    expect(await texts()).toEqual([]); // not by itself
    await confirmAgain(NEW);
    await confirmAgain(NEW); // pressed twice
    await run();
    expect(await textsTo(5)).toHaveLength(1);
    expect(await seen()).toBe('sent');
  });

  test('sent again, a parent who had it all along gets no second one', async () => {
    await giveUp({ mode: 'take_then_hang_up', list: 'busy' }); // it went out the first time, and Twilio cannot say so
    expect(await textsTo(5)).toHaveLength(1);
    await behave({ mode: 'normal', list: 'normal' });
    await confirmAgain(NEW);
    await run();
    expect(await textsTo(5)).toHaveLength(1);
    expect(await seen()).toBe('sent');
  });
});

describe('the day’s record', () => {
  const record = async () => {
    const [{ id }] = await asServer<{ id: string }[]>('/rest/v1/recitations', 'POST', {
      student_id: YUSUF, day: today, kind: 'sabaq', start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76, lines: 6, result: 'good',
      recorded_by: '00000000-0000-4000-8000-000000000002', updated_at: new Date(Date.now() - 3_600_000).toISOString(),
    });
    await asServer('/rest/v1/recitation_mistakes', 'POST', { recitation_id: id, mistakes: COUNT });
    await change({ school_days: [1, 2, 3, 4, 5, 6, 7], daily_message_at: '00:01' });
    sql(`update public.recitations set updated_at = now() - interval '1 hour' where id = '${id}'`);
    await sendMessages();
  };

  test('is never a text, unless the school switches that on as well', async () => {
    switchOn();
    await record();
    await run();
    expect(await asServer<unknown[]>('/rest/v1/messages?kind=eq.daily_record')).not.toEqual([]);
    expect(await texts()).toEqual([]);
  });

  test('switched on, it holds what the app’s message holds', async () => {
    switchOn(', day_record = true');
    await record();
    await run();
    const [body] = await textsTo(1);
    expect(body).toContain('Yusuf Example');
    expect(body).toMatch(/Reply STOP to opt out\.$/);
  });
});

describe('when something goes wrong', () => {
  beforeEach(() => void switchOn());

  test.each([
    ['no answer, but Twilio took it', 'take_then_hang_up', 1],
    ['no answer, and Twilio never got it', 'hang_up', 0],
    ['Twilio is down', 'busy', 0],
    ['an answer that cannot be read', 'no_json', 0],
    ['too many at once', 'too_many', 0],
    ['the key is refused', 'no_access', 0],
  ])('%s: the parent is told once in the end', async (_, mode, before) => {
    await absenceOfYusuf();
    await behave({ mode });
    expect((await run()).failed).toHaveLength(1);
    expect(await texts()).toHaveLength(before);
    await run(); // not before ten minutes have passed
    expect((await requests()).filter(({ method }) => method === 'POST')).toHaveLength(1);

    await behave({ mode: 'normal' });
    later(10);
    await run();
    later(10);
    await run();
    expect(await textsTo(1)).toEqual([ABSENCE]);
    expect((await queue())[0]).toMatchObject({ last_error: null, sid: (await texts())[0].sid });
  });

  test('while Twilio cannot say whether it took a text, it is not sent again', async () => {
    await absenceOfYusuf();
    await behave({ mode: 'take_then_hang_up', list: 'busy' });
    await run();
    await behave({ mode: 'normal' });
    later(10);
    expect((await run()).failed).toEqual(['cannot_look']);
    expect(await texts()).toHaveLength(1);
    await behave({ list: 'normal' });
    later(10);
    await run();
    expect(await texts()).toHaveLength(1);
    expect((await queue())[0].sent_at).not.toBeNull();
  });

  test('a sender that stops right after a text went out does not lead to a second one', async () => {
    await absenceOfYusuf();
    const dies = { ...service(), send: async (text: Parameters<ReturnType<typeof service>['send']>[0]) => Promise.reject(await service().send(text)) };
    await expect(sendTexts({ server, service: dies, until: Date.now() + 5000 })).rejects.toMatchObject({ status: 'accepted' });
    later(10);
    await run();
    expect(await textsTo(1)).toEqual([ABSENCE]);
  });

  test('it is given up after five tries, and staff see that the parent was not told', async () => {
    await absenceOfYusuf();
    await behave({ mode: 'busy' });
    for (let tries = 0; tries < 7; tries++) {
      await run();
      later(10);
    }
    expect((await requests()).filter(({ method }) => method === 'POST')).toHaveLength(5);
    expect((await messages()).find(({ profile_id }) => profile_id === person(1))).toMatchObject({ sent_at: null });
  });

  test('a number that Twilio knows as opted out counts as a STOP', async () => {
    await absenceOfYusuf();
    await behave({ errors: { [number(1)]: 21610 } });
    expect((await run()).failed).toEqual(['opted_out']);
    expect(await agreementOf(1)).toBe('stop');
  });

  test('six senders at the same moment text every parent once', async () => {
    // Everyone with a number in the made-up school agrees.
    sql(`insert into public.text_agreements (id, profile_id, phone, agreed_on, how, wording, confirmed_at)
         select ('bbbbbbbb-0000-4000-8000-0000000001' || right(phone, 2))::uuid, id, phone, current_date - 30, 'later_form', 'Made-up 1', now()
         from public.profiles p where phone like '+1413555%' and exists (select from public.guardians where profile_id = p.id)
           and not exists (select from public.text_agreements where profile_id = p.id)`);
    const links = await asServer<{ student_id: string }[]>('/rest/v1/guardians?select=student_id,profiles!inner(phone)&profiles.phone=not.is.null');
    const children = [...new Set(links.map(({ student_id }) => student_id))];
    await asServer('/rest/v1/attendance', 'POST', children.map((student_id) => ({ student_id, day: today, status: 'absent', marked_by: null })));
    later(60);
    await Promise.all([sendMessages(), sendMessages()]);
    const waiting = (await queue()).length;
    expect(waiting).toBeGreaterThan(15);
    await Promise.all(Array.from({ length: 6 }, () => run()));
    const sent = (await texts()).map(({ to, body }) => `${to} ${body}`);
    expect(sent).toHaveLength(waiting);
    expect(new Set(sent).size).toBe(waiting);
  });
});

describe('what comes from Twilio', () => {
  beforeEach(() => void switchOn());

  test('without Twilio’s signature nothing counts', async () => {
    const fields = { From: number(1), Body: 'STOP', MessageSid: 'SM-reply' };
    const wrong = await signatureOf('another-token', REPLIES, new URLSearchParams(fields));
    const ofAnother = await signatureOf(TOKEN, REPLIES, new URLSearchParams({ ...fields, From: number(2) }));
    for (const signature of [null, '', 'AAAA', wrong, ofAnother]) expect((await fromTwilio(fields, { signature })).status).toBe(403);
    expect((await fromTwilio(fields, { sign: 'https://another.example.com/functions/v1/text-replies' })).status).toBe(403);
    expect(await agreementOf(1)).toBeNull();
    expect(await asServer('/rest/v1/text_stops')).toEqual([]);
  });

  test.each(['STOP', ' stop ', 'Stop', 'UNSUBSCRIBE', 'quit'])('"%s" ends the texts at once, also the one that waits, and Twilio answers it', async (words) => {
    await absenceOfYusuf();
    expect(await reply(1, words)).toEqual(NO_WORDS);
    expect(await agreementOf(1)).toBe('stop');
    await run();
    expect(await texts()).toEqual([]);
    expect(await agreementOf(2)).toBeNull(); // the other parent is not touched
  });

  test('a STOP in words that Twilio does not know is answered here', async () => {
    const { status, body } = await reply(1, 'Please stop texting me');
    expect(status).toBe(200);
    expect(body).toContain(`<Message>${SCHOOL}: You are unsubscribed`);
    expect(await agreementOf(1)).toBe('stop');
  });

  test('a STOP counts while texting is switched off, and START does not bring the agreement back', async () => {
    switchOff();
    await reply(1, 'STOP');
    expect(await agreementOf(1)).toBe('stop');
    switchOn();
    expect(await reply(1, 'START')).toEqual(NO_WORDS);
    expect(await agreementOf(1)).toBe('stop');
    await absenceOfYusuf();
    await run();
    expect(await texts()).toEqual([]);
  });

  test('HELP says who to ask, and anything else changes nothing and gets no answer', async () => {
    expect((await reply(1, 'help')).body).toContain(`${SCHOOL}: For help with our texts, contact the school: office@example.com.`);
    expect(await reply(1, 'HELP', { OptOutType: 'HELP' })).toEqual(NO_WORDS); // Twilio has answered
    expect(await reply(1, 'He will stop by the office at three')).toEqual(NO_WORDS);
    expect(await agreementOf(1)).toBeNull();
  });

  test('it hears what became of a text, in any order, and staff see when it did not arrive', async () => {
    await absenceOfYusuf();
    await run();
    const [{ sid, callback, to }] = await texts();
    const query = new URL(callback).search;
    expect(callback).toBe(`${REPLIES}${query}`);
    const now = (MessageStatus: string, more = {}) => fromTwilio({ MessageSid: sid, MessageStatus, To: to, ...more }, { query });
    for (const status of ['queued', 'sent']) expect(await now(status)).toEqual(NO_WORDS);
    expect((await queue())[0].last_error).toBeNull();
    await now('undelivered', { ErrorCode: '30003' });
    await now('sent');
    expect((await queue())[0].last_error).toBe('twilio_30003');
    expect((await messages()).find(({ profile_id }) => profile_id === person(1))).toMatchObject({ last_error: 'not_delivered' });
    // The number in the address is signed too.
    expect((await fromTwilio({ MessageSid: sid, MessageStatus: 'failed' }, { query: '?text=1', sign: callback })).status).toBe(403);
    await run();
    expect(await texts()).toHaveLength(1);
  });

  test('a report that comes before the sender knows that the text went out counts as the answer', async () => {
    await absenceOfYusuf();
    await behave({ mode: 'take_then_hang_up' });
    await run();
    const [{ sid, callback }] = await texts();
    await fromTwilio({ MessageSid: sid, MessageStatus: 'delivered' }, { query: new URL(callback).search });
    expect((await queue())[0]).toMatchObject({ sid, last_error: null });
    await behave({ mode: 'normal' });
    later(10);
    await run();
    expect(await texts()).toHaveLength(1);
  });

  test('something far too long is not read', async () => {
    expect((await reply(1, `STOP${'x'.repeat(30_000)}`)).status).toBe(413);
  });
});

describe('the Edge Function and its schedule', () => {
  beforeEach(() => void switchOn());

  test('nobody can start it with the app’s own key or none', async () => {
    await absenceOfYusuf();
    expect([(await callFunction('send-texts')).status, (await callFunction('send-texts', publicKey)).status]).toEqual([401, 401]);
    expect(await requests()).toEqual([]);
  });

  test('from the absence to the text through the real functions, and only to the stand-in', async () => {
    await mark(YUSUF, 'absent');
    later(60);
    expect((await callFunction('send-messages', secret)).status).toBe(200);
    expect(await (await callFunction('send-texts', secret)).json()).toEqual({ sent: 2, failed: [] });
    expect((await texts()).map(({ body }) => body)).toEqual([ABSENCE, ABSENCE]);
    expect(new Set((await requests()).map(({ path }) => path))).toEqual(new Set(['/2010-04-01/Accounts/made-up-account/Messages.json']));
  });

  test('the schedule in the database starts it, and only while texting is on', async () => {
    const job = `(select jobid from cron.job where jobname = 'send-texts')`;
    const had = sql(`select count(*) from vault.secrets where name in ('project_url', 'cron_key')`);
    const asked = () => Number(sql(`select count(*) from cron.job_run_details where jobid = ${job} and status = 'succeeded'`));
    await absenceOfYusuf();
    switchOff();
    if (had === '0') sql(`select vault.create_secret('http://kong:8000', 'project_url'); select vault.create_secret('${secret}', 'cron_key')`);
    sql(`select cron.alter_job(${job}, schedule := '1 seconds')`); // every minute would be a long test
    try {
      const start = asked();
      for (let tries = 0; tries < 60 && asked() < start + 2; tries++) await new Promise((resolve) => setTimeout(resolve, 250));
      expect(asked()).toBeGreaterThan(start + 1);
      expect(await requests()).toEqual([]);
      switchOn();
      for (let tries = 0; tries < 60 && (await texts()).length === 0; tries++) await new Promise((resolve) => setTimeout(resolve, 250));
      expect(await textsTo(1)).toEqual([ABSENCE]);
    } finally {
      sql(`select cron.alter_job(${job}, schedule := '* * * * *')`);
      if (had === '0') sql(`delete from vault.secrets where name in ('project_url', 'cron_key')`);
    }
  });
});

test('no part of the server wrote a phone number or the words of a text in its log', () => {
  const written = logs();
  expect(written).toContain('/functions/v1/text-replies'); // it is the right log
  expect(['41355501', 'is absent today', 'signed up for texts', 'stop texting me'].filter((words) => written.includes(words))).toEqual([]);
});
