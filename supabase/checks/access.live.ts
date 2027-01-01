// Everyone who should not get in, trying every table and every function: `npm run access:test`. They talk
// straight to the running local stack, as someone would who does not use the app. Section 21 of docs/SPEC.md
// says who may do what, and TABLES and FUNCTIONS below are that section as code.
//
// What there is to try comes from the database itself. So a new table or function fails here until someone has
// said who may use it.
import { getMe, getUserId, signInWithCode, signOut } from '@/features/auth/api';
import { SessionEnded } from '@/features/auth/rules';

import { asServer, student } from './live';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publicKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const { realFetch, runProgram } = globalThis as unknown as {
  realFetch: typeof fetch;
  runProgram: (name: string, args: string[], input?: string) => string;
};
const sql = (command: string) => runProgram('docker', ['exec', '-i', 'supabase_db_controlpad', 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1'], command);
const lines = (command: string) => sql(command).split('\n').filter(Boolean);

const made = (n: string) => `00000000-0000-4000-8000-000000000${n}`;
const [ADMIN, KAREEM, MARYAM] = ['001', '002', '003'].map(made);
const [CLASS_1, CLASS_2] = ['201', '202'].map(made);
const MATH = made('402');
/** Whose records they try to reach: student 13, in Maryam's class, and the one parent. */
const CHILD = student(13);
const CHILDS_PARENT = made('111');
const CHILDS_PHONE = 'ExponentPushToken[the-right-parent]';
const ANOTHER_PHONE = 'ExponentPushToken[another]';
/** Of the one parent, who agreed to texts and has one waiting. Nobody on the list of STOPs is in the made-up school. */
const CHILDS_NUMBER = '+14135550111';
const STOPPED_NUMBER = '+14135550198';
const REPORT = 'aaaaaaaa-0000-4000-8000-000000000001';
const ANNOUNCEMENT = 'aaaaaaaa-0000-4000-8000-000000000002';
const NEW_ID = 'aaaaaaaa-0000-4000-8000-000000000003';
const AGREEMENT = 'aaaaaaaa-0000-4000-8000-000000000004';
const RECITATION = () => sql(`select id from public.recitations where student_id = '${CHILD}' order by day desc, id limit 1`);

// The people --------------------------------------------------------------------------------------

type Person = {
  id: string;
  token?: string;
  /** The students whose lessons this person may change, and the ones they may read. */
  manages: string[];
  reads: string[];
  isAdmin?: boolean;
  isStaff?: boolean;
  /** The login service ended this session, or the whole login is gone. The token has not run out yet. */
  session?: 'ended' | 'deleted';
};
const nobody = (id: string): Person => ({ id, manages: [], reads: [] });
const people: Record<string, Person> = {};
let class1: string[];
let class2: string[];
const WRONG = [
  'a visitor who is not signed in',
  'a parent of another child in the class',
  'the teacher of another class, who has a child in this one',
  'a teacher of this class who was made inactive',
  'an admin who was made inactive',
  'a parent who was unlinked from this child',
  'a teacher of this class whose login was removed',
  'whoever used an address that an admin has corrected since',
  'a parent of this child who signed out on every phone',
  'the lost phone of a teacher of this class who was made inactive, and works here again',
] as const;
const RIGHT = ['the teacher of this class', 'the parent of this child', 'an admin'] as const;

type Answer = { status: number; body: unknown };
async function ask(person: Person | null, path: string, method = 'GET', body?: unknown, more: Record<string, string> = {}): Promise<Answer> {
  const response = await realFetch(`${url}${path}`, {
    method,
    headers: { apikey: publicKey, 'content-type': 'application/json', prefer: 'return=representation', ...(person?.token && { authorization: `Bearer ${person.token}` }), ...more },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  try {
    return { status: response.status, body: JSON.parse(text) };
  } catch {
    return { status: response.status, body: text };
  }
}

/** A code that the server made, so that nobody has to read an email. */
const codeFor = async (email: string) => (await asServer<{ email_otp: string }>('/auth/v1/admin/generate_link', 'POST', { type: 'magiclink', email })).email_otp;
type Session = { access_token: string; refresh_token: string; user: { id: string } };
async function signIn(email: string): Promise<Session> {
  const { status, body } = await ask(null, '/auth/v1/verify', 'POST', { email, token: await codeFor(email), type: 'email' });
  expect(status).toBe(200);
  return body as Session;
}

/** Calls the two Edge Functions as the app does. */
const callFunction = (person: Person | null, name: string, body?: unknown) => ask(person, `/functions/v1/${name}`, 'POST', body ?? {});

const addLogin = (name: string) =>
  asServer<{ id: string }>('/auth/v1/admin/users', 'POST', { email: `wrong-${name}@example.com`, email_confirm: true });
const addPerson = async (name: string) => {
  const { id } = await addLogin(name);
  sql(`insert into public.profiles (id, full_name, email) values ('${id}', 'Wrong ${name}', 'wrong-${name}@example.com')`);
  return id;
};

const tidy = () =>
  sql(`delete from auth.users where email like 'wrong-%';
       delete from public.absence_reports where id::text like 'aaaaaaaa%';
       delete from public.announcements where id::text like 'aaaaaaaa%';
       delete from public.text_agreements where id::text like 'aaaaaaaa%';
       delete from public.text_stops where phone = '${STOPPED_NUMBER}';
       delete from public.push_tickets;
       delete from public.push_tokens;
       delete from public.times_away where left_on = '2026-01-05';
       delete from public.earlier_days where until = '2026-01-05';`);

/** The hourly clean-up waits. At 37 minutes past the hour it would empty the list of sign-ins that a test below looks at. */
const cleanUp = (active: boolean) => sql(`select cron.alter_job(jobid, active := ${active}) from cron.job where jobname = 'forget-old-sign-ins'`);

beforeAll(async () => {
  cleanUp(false);
  tidy();
  // Rows about the child in the tables that the made-up school leaves empty.
  sql(`insert into public.absence_reports (id, student_id, first_day, last_day, reason, reported_by)
         values ('${REPORT}', '${CHILD}', private.school_today() + 1, private.school_today() + 1, 'A made-up reason', '${CHILDS_PARENT}');
       insert into public.announcements (id, text, class_ids) values ('${ANNOUNCEMENT}', 'For Class 2 only', array['${CLASS_2}']::uuid[]);
       insert into public.announcement_reads (announcement_id, profile_id) values ('${ANNOUNCEMENT}', '${CHILDS_PARENT}');
       insert into public.push_tokens (token, profile_id) values ('${CHILDS_PHONE}', '${CHILDS_PARENT}');
       insert into public.push_tickets (id, profile_id, phone_id) values ('wrong-people', '${CHILDS_PARENT}', '${NEW_ID}');
       insert into public.text_agreements (id, profile_id, phone, agreed_on, how, wording) values ('${AGREEMENT}', '${CHILDS_PARENT}', '${CHILDS_NUMBER}', '2026-01-05', 'enrollment_form', 'Made-up 1');
       insert into public.texts (agreement_id, kind, student_id, day) values ('${AGREEMENT}', 'absence', '${CHILD}', private.school_today());
       insert into public.text_stops (phone) values ('${STOPPED_NUMBER}');
       insert into public.times_away (student_id, left_on, back_on) values ('${CHILD}', '2026-01-05', '2026-01-06');
       insert into public.earlier_days (student_id, until, days) values ('${CHILD}', '2026-01-05', '{1}');`);

  class1 = lines(`select id from public.students where class_id = '${CLASS_1}'`);
  class2 = lines(`select id from public.students where class_id = '${CLASS_2}'`);
  const everyone = [...class1, ...class2];
  const token = async (email: string) => (await signIn(email)).access_token;

  people['the teacher of this class'] = { id: MARYAM, token: await token('maryam@example.com'), manages: class2, reads: class2, isStaff: true };
  people['the parent of this child'] = { id: CHILDS_PARENT, token: await token('parent11@example.com'), manages: [], reads: [CHILD] };
  people['an admin'] = { id: ADMIN, token: await token('admin@example.com'), manages: everyone, reads: everyone, isStaff: true, isAdmin: true };

  people['a visitor who is not signed in'] = nobody('');
  people['a parent of another child in the class'] = { id: made('112'), token: await token('parent12@example.com'), manages: [], reads: [student(14)] };
  people['the teacher of another class, who has a child in this one'] = { id: KAREEM, token: await token('kareem@example.com'), manages: class1, reads: [...class1, student(11)], isStaff: true };

  // The others come in as the right person, and only then stop being one. Their token is still good for an hour.
  const NAMES = ['inactive', 'former', 'unlinked', 'removed', 'typo', 'left', 'back'];
  const [inactive, former, unlinked, removed, typo, left, back] = await Promise.all(NAMES.map(addPerson));
  sql(`insert into public.staff (profile_id, display_name, is_admin) values ('${inactive}', 'Inactive', false), ('${former}', 'Former', true), ('${removed}', 'Removed', false), ('${back}', 'Back', false);
       insert into public.class_teachers (class_id, teacher_id) values ('${CLASS_2}', '${inactive}'), ('${CLASS_2}', '${removed}'), ('${CLASS_2}', '${back}');
       insert into public.guardians (profile_id, student_id) values ('${unlinked}', '${CHILD}'), ('${typo}', '${CHILD}'), ('${left}', '${CHILD}');`);
  const open: Record<string, Session> = {};
  for (const name of NAMES) {
    open[name] = await signIn(`wrong-${name}@example.com`);
    const { body } = await ask({ ...nobody(''), token: open[name].access_token }, `/rest/v1/students?id=eq.${CHILD}&select=id`);
    expect(body).toEqual([{ id: CHILD }]); // until now they were right
  }
  const wasRight = (name: string, more: Partial<Person> = {}): Person => ({ ...nobody(open[name].user.id), token: open[name].access_token, ...more });
  people['a teacher of this class whose login was removed'] = wasRight('removed', { session: 'deleted' });
  people['whoever used an address that an admin has corrected since'] = wasRight('typo', { session: 'ended' });
  people['a parent of this child who signed out on every phone'] = wasRight('left', { session: 'ended' });
  people['the lost phone of a teacher of this class who was made inactive, and works here again'] = wasRight('back', { session: 'ended' });

  // Whoever had the mistyped address also gets messages on their phone.
  expect((await ask(people['whoever used an address that an admin has corrected since'], '/rest/v1/rpc/register_push_token', 'POST', { p_token: 'ExponentPushToken[the-wrong-phone]' })).status).toBe(204);

  const admin = people['an admin'];
  const change = async (path: string, method: string, body?: unknown) => expect((await ask(admin, path, method, body)).status).toBeLessThan(300);
  await change(`/rest/v1/staff?profile_id=in.(${inactive},${former},${back})`, 'PATCH', { is_active: false });
  await change(`/rest/v1/staff?profile_id=eq.${back}`, 'PATCH', { is_active: true });
  await change(`/rest/v1/guardians?profile_id=eq.${unlinked}`, 'DELETE');
  expect(await callFunction(admin, 'manage-people', { action: 'remove', person_id: removed })).toEqual({ status: 200, body: { person_id: removed } });
  const corrected = { full_name: 'Wrong typo', email: 'wrong-corrected@example.com', phone: null };
  expect(await callFunction(admin, 'manage-people', { action: 'change', person_id: typo, details: corrected })).toEqual({ status: 200, body: { person_id: typo } });
  expect((await ask(wasRight('left'), '/auth/v1/logout?scope=global', 'POST')).status).toBe(204);

  // These three are signed out on every phone. Their login still works, so they come in again and try from there.
  for (const [name, who] of [
    ['inactive', 'a teacher of this class who was made inactive'],
    ['former', 'an admin who was made inactive'],
    ['unlinked', 'a parent who was unlinked from this child'],
  ]) {
    expect((await ask(wasRight(name), '/rest/v1/students?select=id')).status).toBe(401);
    people[who] = nobody(open[name].user.id);
    people[who].token = (await signIn(`wrong-${name}@example.com`)).access_token;
  }
}, 60_000);

afterAll(() => {
  cleanUp(true);
  tidy();
});

// Tables --------------------------------------------------------------------------------------------

type Row = Record<string, unknown>;
type Table = {
  /** Who reads a row, or null when the app has no access at all. */
  read: ((row: Row, person: Person) => boolean) | null;
  /** What to ask for, when it is not everything. */
  columns?: string;
  /** A row about the child, or about the school. None of the wrong people may change it. */
  row: () => string;
  /** Something that would be worth changing in it. */
  change: Row;
};

const ofStudent = (row: Row, { reads }: Person) => reads.includes(String(row.student_id));
const belongs = ({ isStaff, reads }: Person) => isStaff === true || reads.length > 0;
const isStaff = (_: Row, person: Person) => person.isStaff === true;
let lessonOf: Map<string, string>; // the student of each lesson
let takes: Set<string>; // which student takes which school class

const aboutChild = () => `student_id=eq.${CHILD}`;
const TABLES: Record<string, Table> = {
  absence_reports: { read: ofStudent, row: () => `id=eq.${REPORT}`, change: { status: 'excused' } },
  announcement_reads: { read: null, row: () => `announcement_id=eq.${ANNOUNCEMENT}`, change: { read_at: '2026-01-01' } },
  announcements: { read: (_, { isAdmin }) => isAdmin === true, row: () => `id=eq.${ANNOUNCEMENT}`, change: { text: 'Changed' } },
  attendance: { read: ofStudent, row: aboutChild, change: { status: 'absent' } },
  class_teachers: { read: isStaff, row: () => `teacher_id=eq.${MARYAM}`, change: { teacher_id: KAREEM } },
  classes: { read: isStaff, row: () => `id=eq.${CLASS_2}`, change: { name: 'Changed' } },
  course_students: { read: ofStudent, row: aboutChild, change: { course_id: MATH } },
  courses: { read: (row, { isStaff, reads }) => isStaff === true || reads.some((one) => takes.has(`${one}|${row.id}`)), row: () => `id=eq.${MATH}`, change: { name: 'Changed' } },
  earlier_days: { read: null, row: aboutChild, change: { days: null } },
  finished_juz: { read: ofStudent, row: aboutChild, change: { finished_on: '2026-01-01' } },
  grades: { read: ofStudent, row: aboutChild, change: { grade: 100 } },
  guardians: { read: (row, { id, isAdmin }) => isAdmin === true || row.profile_id === id, row: aboutChild, change: { student_id: student(14) } },
  messages: { read: (row, { manages }) => manages.includes(String(row.student_id)), row: () => `report_id=eq.${REPORT}`, change: { body: 'Changed' } },
  next_portions: { read: ofStudent, row: aboutChild, change: { is_repeat: true } },
  profiles: { read: (row, { id, isAdmin }) => isAdmin === true || row.id === id, row: () => `id=eq.${CHILDS_PARENT}`, change: { full_name: 'Changed' } },
  push_tickets: { read: null, row: () => 'id=eq.wrong-people', change: { message_id: null } },
  push_tokens: { read: (row, { id, isAdmin }) => isAdmin === true || row.profile_id === id, columns: 'profile_id', row: () => `profile_id=eq.${CHILDS_PARENT}`, change: { profile_id: KAREEM } },
  recitation_mistakes: { read: (row, { manages }) => manages.includes(lessonOf.get(String(row.recitation_id)) ?? ''), row: () => `recitation_id=eq.${sql(`select recitation_id from public.recitation_mistakes m join public.recitations r on r.id = m.recitation_id where r.student_id = '${CHILD}' limit 1`)}`, change: { mistakes: 0 } },
  recitations: { read: ofStudent, row: aboutChild, change: { result: 'fail' } },
  schedules: { read: (_, person) => belongs(person), row: () => 'name=neq.', change: { starts_at: '23:00' } },
  school_breaks: { read: (_, person) => belongs(person), row: () => 'name=neq.', change: { name: 'Changed' } },
  school_settings: { read: (_, person) => belongs(person), row: () => 'id=eq.true', change: { school_name: 'Changed' } },
  staff: { read: (row, person) => belongs(person) || row.profile_id === person.id, row: () => `profile_id=eq.${MARYAM}`, change: { is_active: false } },
  student_setup: { read: ofStudent, row: aboutChild, change: { current_juz: 30 } },
  students: { read: (row, { reads }) => reads.includes(String(row.id)), row: () => `id=eq.${CHILD}`, change: { class_id: CLASS_1 } },
  text_agreements: { read: null, row: () => `id=eq.${AGREEMENT}`, change: { ended_at: null } },
  text_stops: { read: null, row: () => `phone=eq.${encodeURIComponent(STOPPED_NUMBER)}`, change: { started_at: '2026-01-01' } },
  text_wordings: { read: (_, { isAdmin }) => isAdmin === true, row: () => 'version=neq.', change: { words: 'Changed' } },
  texts: { read: null, row: () => `agreement_id=eq.${AGREEMENT}`, change: { attempts: 5 } },
  times_away: { read: null, row: aboutChild, change: { back_on: '2026-02-01' } },
};
const TABLE_NAMES = Object.keys(TABLES);

let keys: Record<string, string>; // of each table, its primary key

/** All rows that this person gets, or the code of the refusal. The server gives at most 1000 at once. */
async function readAll(person: Person, table: string, columns = '*', order: string): Promise<Row[] | string> {
  const rows: Row[] = [];
  for (;;) {
    const { status, body } = await ask(person, `/rest/v1/${table}?select=${columns}&order=${order}&limit=1000&offset=${rows.length}`);
    if (status !== 200) return String((body as { code?: string }).code);
    rows.push(...(body as Row[]));
    if ((body as Row[]).length < 1000) return rows;
  }
}

async function asServerAll(table: string, columns = '*'): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const some = await asServer<Row[]>(`/rest/v1/${table}?select=${columns}&order=${columns === '*' ? keys[table] : columns}&limit=1000&offset=${rows.length}`);
    rows.push(...some);
    if (some.length < 1000) return rows;
  }
}

/** The whole database and every login, in a form that shows any difference. */
const everything = () =>
  lines(`select format('select %L || '' '' || count(*) || '' '' || coalesce(md5(string_agg(t::text, '','' order by t::text)), '''') from %I.%I t', schemaname || '.' || tablename, schemaname, tablename)
           from pg_tables where schemaname in ('public', 'private') and tablename <> 'clean_up' order by schemaname, tablename \\gexec
         select md5(string_agg(concat_ws(' ', id, email, phone, encrypted_password, email_change, phone_change), ',' order by id)) from auth.users;`);

beforeAll(() => {
  takes = new Set(lines('select student_id, course_id from public.course_students'));
  keys = Object.fromEntries(lines(`select i.indrelid::regclass, string_agg(a.attname, ',' order by a.attnum) from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
    where i.indisprimary and i.indrelid in (select oid from pg_class where relnamespace = 'public'::regnamespace) group by 1`).map((line) => line.replace(/^public\./, '').split('|')));
  lessonOf = new Map(lines('select id, student_id from public.recitations').map((line) => line.split('|') as [string, string]));
});

test('every table and every function that the app can reach is listed here', () => {
  expect(lines(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm', 'f') order by relname collate "C"`)).toEqual([...TABLE_NAMES].sort());
  expect(lines(`select proname from pg_proc where pronamespace = 'public'::regnamespace order by proname collate "C"`)).toEqual([...Object.keys(FUNCTIONS), ...Object.keys(SERVER_ONLY)].sort());
});

describe.each([...WRONG, ...RIGHT])('%s', (name) => {
  test('reads what the spec says, and nothing else, from every table', async () => {
    const person = people[name];
    for (const [table, { read, columns }] of Object.entries(TABLES)) {
      const got = await readAll(person, table, columns, columns ?? keys[table]);
      if (person.session === 'ended' || !person.token || read === null) {
        expect([table, got]).toEqual([table, person.session === 'ended' ? 'PT401' : '42501']);
        continue;
      }
      const all = await asServerAll(table, columns);
      expect(all.length).toBeGreaterThan(0);
      const allowed = person.session === 'deleted' ? [] : all.filter((row) => read(row, person));
      expect([table, (got as Row[]).length]).toEqual([table, allowed.length]);
      const text = (rows: Row[]) => rows.map((row) => JSON.stringify(row)).sort();
      expect(text(got as Row[])).toEqual(text(allowed));
    }
  }, 30_000);
});


/** Refused out loud, or done to no row at all. A request that is broken proves nothing, so that fails. */
const isRefusal = ({ status, body }: Answer) => [401, 403].includes(status) && ['42501', 'PT401'].includes((body as { code: string }).code);
const didNothing = ({ status, body }: Answer) => (status === 200 || status === 204) && (body === '' || body === null || (Array.isArray(body) && body.length === 0));

describe.each(WRONG)('%s', (name) => {
  test('adds, changes and deletes nothing in any table', async () => {
    const person = people[name];
    const before = everything();
    const problems: string[] = [];
    for (const [table, { row, change }] of Object.entries(TABLES)) {
      const where = row();
      const [one] = await asServer<Row[]>(`/rest/v1/${table}?${where}&limit=1`);
      // The number of a message is the database's own, so a request with one would be broken, and not refused.
      if (typeof one.id === 'number') delete one.id;
      const copy = { ...one, ...(typeof one.id === 'string' && { id: NEW_ID }) };
      const answers = {
        add: await ask(person, `/rest/v1/${table}`, 'POST', copy),
        replace: await ask(person, `/rest/v1/${table}`, 'POST', { ...one, ...change }, { prefer: 'return=representation,resolution=merge-duplicates' }),
        change: await ask(person, `/rest/v1/${table}?${where}`, 'PATCH', change),
        delete: await ask(person, `/rest/v1/${table}?${where}`, 'DELETE'),
      };
      for (const [what, answer] of Object.entries(answers)) {
        const fine = isRefusal(answer) || ((what === 'change' || what === 'delete') && didNothing(answer));
        if (!fine) problems.push(`${what} ${table}: ${answer.status} ${JSON.stringify(answer.body).slice(0, 200)}`);
      }
    }
    // And what would make them someone else.
    for (const [table, body] of [
      ['staff', { profile_id: person.id || NEW_ID, display_name: 'Me', is_admin: true }],
      ['class_teachers', { class_id: CLASS_2, teacher_id: person.id || NEW_ID }],
      ['guardians', { profile_id: person.id || NEW_ID, student_id: CHILD }],
    ] as const) {
      const answer = await ask(person, `/rest/v1/${table}`, 'POST', body, { prefer: 'resolution=merge-duplicates' });
      if (!isRefusal(answer)) problems.push(`become ${table}: ${answer.status} ${JSON.stringify(answer.body).slice(0, 200)}`);
    }
    expect(problems).toEqual([]);
    expect(everything()).toEqual(before);
  }, 30_000);
});

// Functions ------------------------------------------------------------------------------------------

const today = () => sql('select private.school_today()');
const portion = { start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76, lines: 6 };
type Case = { send: () => Row; /** What the wrong people get. */ answer: 'refused' | 'nothing' | 'the time' };
const FUNCTIONS: Record<string, Case> = {
  class_progress: { send: () => ({}), answer: 'refused' },
  confirm_again: { send: () => ({ p_id: AGREEMENT }), answer: 'refused' },
  decide_absence: { send: () => ({ p_id: REPORT, p_from: 'waiting', p_to: 'excused' }), answer: 'refused' },
  delete_grade: { send: () => ({ p_student_id: CHILD, p_grade_id: sql(`select id from public.grades where student_id = '${CHILD}' limit 1`) }), answer: 'refused' },
  delete_recitation: { send: () => ({ p_student_id: CHILD, p_recitation_id: RECITATION() }), answer: 'refused' },
  early_warnings: { send: () => ({}), answer: 'refused' },
  end_text_agreement: { send: () => ({ p_id: AGREEMENT }), answer: 'refused' },
  juz_heard: { send: () => ({ p_class_id: CLASS_2, p_day: today(), p_student_id: CHILD }), answer: 'nothing' },
  low_grades: { send: () => ({}), answer: 'refused' },
  my_announcements: { send: () => ({}), answer: 'nothing' },
  read_announcement: { send: () => ({ p_id: ANNOUNCEMENT }), answer: 'nothing' },
  record_text_agreement: {
    send: () => ({ p_id: NEW_ID, p_profile_id: CHILDS_PARENT, p_phone: CHILDS_NUMBER, p_agreed_on: today(), p_how: 'enrollment_form', p_wording: 'Made-up 1' }),
    answer: 'refused',
  },
  register_push_token: { send: () => ({ p_token: ANOTHER_PHONE }), answer: 'nothing' },
  remove_push_token: { send: () => ({ p_token: CHILDS_PHONE }), answer: 'nothing' },
  report_absence: { send: () => ({ p_id: NEW_ID, p_student_id: CHILD, p_first_day: today(), p_last_day: today(), p_reason: 'Made up' }), answer: 'refused' },
  save_grade: { send: () => ({ p_student_id: CHILD, p_course_id: MATH, p_changes: { grade: 100 }, p_save_id: NEW_ID }), answer: 'refused' },
  save_recitation: { send: () => ({ p_student_id: CHILD, p_day: today(), p_kind: 'sabaq', p_slot: 1, p_portion: portion, p_mistakes: 0, p_result: 'good', p_save_id: NEW_ID }), answer: 'refused' },
  server_time: { send: () => ({}), answer: 'the time' },
  take_back_absence: { send: () => ({ p_id: REPORT }), answer: 'refused' },
  text_status: { send: () => ({ p_profile_id: CHILDS_PARENT }), answer: 'refused' },
  who_comes: { send: () => ({ p_class_id: CLASS_2, p_day: today() }), answer: 'nothing' },
};
/** For the senders, which have the server's own key, and for the server itself. With what it takes to call them. */
const SERVER_ONLY: Record<string, Row> = {
  announcements_to_send: { p_ids: [1] },
  check_session: {},
  claim_due_messages: {},
  claim_due_texts: {},
  clean_up_is_late: {},
  hand_over_to_texts: { p_ids: [1] },
  text_accepted: { p_id: 1, p_sid: 'wrong' },
  text_outcome: { p_id: 1, p_sid: 'wrong', p_arrived: false },
  text_refused: { p_id: 1, p_why: 'wrong', p_final: true },
  text_reply: { p_phone: CHILDS_NUMBER, p_word: 'stop' },
};

/** A parent sees the ones for everyone, and the ones for the classes of their own children. */
const maySeeAnnouncement = ({ isStaff, reads, id: me }: Person, { text }: Row) =>
  (isStaff ? me === KAREEM : reads.length > 0) && (text !== 'For Class 2 only' || reads.some((one) => class2.includes(one)));

describe.each(WRONG)('%s', (name) => {
  test('gets nothing out of any function, and changes nothing with one', async () => {
    const person = people[name];
    const before = everything();
    const problems: string[] = [];
    const note = (what: string, { status, body }: Answer) => problems.push(`${what}: ${status} ${JSON.stringify(body).slice(0, 200)}`);
    for (const [fn, { send, answer }] of Object.entries(FUNCTIONS)) {
      const got = await ask(person, `/rest/v1/rpc/${fn}`, 'POST', send());
      if (!person.token || person.session === 'ended' || answer === 'refused') {
        if (!isRefusal(got)) note(fn, got);
      } else if (answer === 'nothing') {
        const rows = Array.isArray(got.body) ? (got.body as Row[]) : [];
        const wrong = rows.filter((row) => (fn === 'my_announcements' ? !maySeeAnnouncement(person, row) : !person.reads.includes(String(row.student_id))));
        // Someone who belongs here may have a phone of their own. A login that is gone may not.
        if (fn === 'register_push_token' ? got.status !== (person.session === 'deleted' ? 400 : 204) : got.status >= 300 || wrong.length > 0) note(fn, got);
      }
    }
    for (const [fn, send] of Object.entries(SERVER_ONLY).filter(([one]) => one !== 'check_session')) {
      const got = await ask(person, `/rest/v1/rpc/${fn}`, 'POST', send);
      if (!isRefusal(got)) note(fn, got);
    }
    expect(problems).toEqual([]);
    // What they may do: read an announcement that is for them, and have a phone.
    sql(`delete from public.announcement_reads where announcement_id = '${ANNOUNCEMENT}' and profile_id <> '${CHILDS_PARENT}';
         delete from public.push_tokens where token = '${ANOTHER_PHONE}'`);
    expect(everything()).toEqual(before);
  }, 30_000);
});

// The Edge Functions ------------------------------------------------------------------------------------

describe.each(WRONG)('%s', (name) => {
  test('gets nothing done by an Edge Function', async () => {
    const person = people[name];
    const before = everything();
    const details = { full_name: 'Changed', email: 'wrong-changed@example.com', phone: null };
    for (const body of [
      { action: 'add', details, staff: { display_name: 'Me', is_admin: true, class_ids: [CLASS_2] }, child_ids: [] },
      { action: 'change', person_id: CHILDS_PARENT, details },
      { action: 'remove', person_id: CHILDS_PARENT },
    ]) {
      const { status, body: answer } = await callFunction(person, 'manage-people', body);
      if (person.token) expect([status, answer]).toEqual([403, { problem: 'not_admin' }]);
      else expect(status).toBe(401);
    }
    for (const sender of ['send-messages', 'send-texts']) expect((await callFunction(person, sender)).status).toBe(401);
    expect((await callFunction(person, 'text-replies')).status).toBe(403); // it only listens to Twilio's signature
    // Anyone who is signed in may delete their own account, so only the others are tried here.
    if (!person.token || person.session === 'ended') expect((await callFunction(person, 'delete-my-account')).status).toBe(401);
    if (person.session === 'deleted') expect(await callFunction(person, 'delete-my-account')).toEqual({ status: 200, body: { person_id: person.id } });
    expect(everything()).toEqual(before);
  });
});

// Logins -------------------------------------------------------------------------------------------------

test('nobody changes what their own login signs in with, or gives it a password', async () => {
  const parent = people['a parent of another child in the class'];
  const before = everything();
  const since = new Date(Date.now() - 1000).toISOString();
  for (const change of [
    { email: 'wrong-mine@example.com' },
    { phone: '+14135550999' }, // as if it were theirs
    { password: '123456' },
    { email: 'wrong-mine@example.com', password: '123456' },
  ]) {
    expect([change, (await ask(parent, '/auth/v1/user', 'PUT', change)).status]).toEqual([change, 500]);
  }
  expect((await ask(null, '/auth/v1/token?grant_type=password', 'POST', { email: 'parent12@example.com', password: '123456' })).status).toBe(400);
  expect(everything()).toEqual(before);
  expect(serverLog(since, 'db')).not.toContain('wrong-mine');
});

test('a corrected address takes the phones along, and the right person signs in with the new one', async () => {
  expect(lines(`select token from public.push_tokens`)).toEqual([CHILDS_PHONE]);
  const { access_token, user } = await signIn('wrong-corrected@example.com');
  expect(user.id).toBe(people['whoever used an address that an admin has corrected since'].id);
  const rightOne: Person = { ...nobody(user.id), token: access_token };
  expect((await ask(rightOne, '/rest/v1/students?select=id')).body).toEqual([{ id: CHILD }]);
});

/** Two phones of one person, both on the list for messages. */
async function twoPhones(name: string) {
  const phones = [await signIn(`wrong-${name}@example.com`), await signIn(`wrong-${name}@example.com`)]; // a new code ends the one before
  for (const [n, { user, access_token }] of phones.entries()) {
    const added = await ask({ ...nobody(user.id), token: access_token }, '/rest/v1/rpc/register_push_token', 'POST', { p_token: `ExponentPushToken[${name}-${n}]` });
    expect(added.status).toBe(204);
  }
  return phones;
}
const isIn = async ({ user, access_token }: Session) => (await ask({ ...nobody(user.id), token: access_token }, '/rest/v1/profiles?select=id')).status === 200;
const canRenew = async ({ refresh_token }: Session) => (await ask(null, '/auth/v1/token?grant_type=refresh_token', 'POST', { refresh_token })).status === 200;
const phonesOf = (id: string) => lines(`select token from public.push_tokens where profile_id = '${id}'`).length;
const seesChild = async ({ user, access_token }: Session) =>
  JSON.stringify((await ask({ ...nobody(user.id), token: access_token }, `/rest/v1/students?id=eq.${CHILD}&select=id`)).body) === JSON.stringify([{ id: CHILD }]);

type Way = (id: string) => unknown;
const asAdmin = (path: string, method: string, body?: unknown) => ask(people['an admin'], path, method, body);
const WAYS: [string, Way, Way][] = [
  ['an admin in the app', (id) => asAdmin(`/rest/v1/staff?profile_id=eq.${id}`, 'PATCH', { is_active: false }), (id) => asAdmin(`/rest/v1/staff?profile_id=eq.${id}`, 'PATCH', { is_active: true })],
  ['the key of the server', (id) => asServer(`/rest/v1/staff?profile_id=eq.${id}`, 'PATCH', { is_active: false }), (id) => asServer(`/rest/v1/staff?profile_id=eq.${id}`, 'PATCH', { is_active: true })],
  ['the database itself', (id) => sql(`update public.staff set is_active = false where profile_id = '${id}'`), (id) => sql(`update public.staff set is_active = true where profile_id = '${id}'`)],
  [
    'taking them off the staff',
    (id) => asAdmin(`/rest/v1/staff?profile_id=eq.${id}`, 'DELETE'),
    (id) => sql(`insert into public.staff (profile_id, display_name) values ('${id}', 'Again'); insert into public.class_teachers (class_id, teacher_id) values ('${CLASS_2}', '${id}')`),
  ],
];
test.each(WAYS)('a phone that was signed in stays out after its teacher was switched off and on again by %s', async (by, off, on) => {
  const id = people['the lost phone of a teacher of this class who was made inactive, and works here again'].id;
  const phones = await twoPhones('back');
  expect(await Promise.all(phones.map(seesChild))).toEqual([true, true]);
  expect(phonesOf(id)).toBe(2);

  await off(id);
  expect(lines(`select is_active from public.staff where profile_id = '${id}'`)).not.toContain('t');
  expect(phonesOf(id)).toBe(0);
  expect(await Promise.all(phones.map(isIn))).toEqual([false, false]);
  expect(await canRenew(phones[0])).toBe(false);

  // Whoever has the phone may also get the email with the code.
  phones.push(await signIn('wrong-back@example.com'));
  await on(id);
  for (const phone of phones) expect([await isIn(phone), await canRenew(phone)]).toEqual([false, false]);
  expect(await seesChild(await signIn('wrong-back@example.com'))).toBe(true); // with a new code
});

test('the same for a parent who loses the last child here, and not before', async () => {
  const { id } = people['a parent who was unlinked from this child'];
  sql(`insert into public.guardians (profile_id, student_id) values ('${id}', '${CHILD}'), ('${id}', '${student(14)}')`);
  const phones = await twoPhones('unlinked');
  expect((await asAdmin(`/rest/v1/guardians?profile_id=eq.${id}&student_id=eq.${student(14)}`, 'DELETE')).status).toBe(200);
  expect([await Promise.all(phones.map(seesChild)), phonesOf(id)]).toEqual([[true, true], 2]); // the other child is still here

  expect((await asAdmin(`/rest/v1/guardians?profile_id=eq.${id}`, 'DELETE')).status).toBe(200);
  // Whoever has the phone may also get the email with the code. Two children linked in one go are both the first.
  phones.push(await signIn('wrong-unlinked@example.com'));
  expect(await seesChild(phones[2])).toBe(false);
  const both = [CHILD, student(14)].map((student_id) => ({ profile_id: id, student_id }));
  expect((await asAdmin('/rest/v1/guardians', 'POST', both)).status).toBe(201);
  expect([await Promise.all(phones.map(isIn)), await Promise.all(phones.map(canRenew)), phonesOf(id)]).toEqual([[false, false, false], [false, false, false], 0]);
  expect(await seesChild(await signIn('wrong-unlinked@example.com'))).toBe(true);
  sql(`delete from public.guardians where profile_id = '${id}'`);
});

test('the app shows the sign-in when a session has ended, and nothing at all when the login is gone', async () => {
  const inApp = async (name: string) => {
    await signOut();
    await signInWithCode({ email: `wrong-${name}@example.com`, code: await codeFor(`wrong-${name}@example.com`) });
    return (await getUserId()) ?? '';
  };
  globalThis.fetch = realFetch;
  try {
    const left = await inApp('left');
    expect(await getMe(left)).toMatchObject({ isParent: true });
    sql(`delete from auth.sessions where user_id = '${left}'`);
    await expect(getMe(left)).rejects.toBeInstanceOf(SessionEnded); // useMe then signs out, which opens the sign-in

    const unlinked = await inApp('unlinked');
    expect(await getMe(unlinked)).toMatchObject({ isParent: false });
    sql(`delete from auth.users where id = '${unlinked}'`);
    expect(await getMe(unlinked)).toBeNull();
    expect(await getUserId()).toBe(unlinked); // still on the phone, which then clears itself
  } finally {
    await signOut();
  }
});

test('one person cannot fill the list of phones', async () => {
  const parent = people['a parent of another child in the class'];
  const save = (token: string | null) => ask(parent, '/rest/v1/rpc/register_push_token', 'POST', { p_token: token });
  for (let n = 1; n <= 12; n++) expect((await save(`ExponentPushToken[many-${n}]`)).status).toBe(204);
  expect((await save('ExponentPushToken[many-3]')).status).toBe(204); // the first ones are off the list, and one comes back
  const mine = lines(`select token from public.push_tokens where profile_id = '${parent.id}' order by updated_at`);
  expect(mine).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12, 3].map((n) => `ExponentPushToken[many-${n}]`));
  for (const bad of ['', null, 'x'.repeat(201)]) expect((await save(bad)).status).toBe(400);
  expect(lines(`select token from public.push_tokens where profile_id = '${CHILDS_PARENT}'`)).toEqual([CHILDS_PHONE]);
});

// What is left behind --------------------------------------------------------------------------------------

const serverLog = (since: string, part: string) => runProgram('sh', ['-c', `docker logs --since ${since} supabase_${part}_controlpad 2>&1`]);

test('the words of a broken request are in no log', async () => {
  const since = new Date(Date.now() - 1000).toISOString();
  const parent = people['a parent of another child in the class'];
  const admin = people['an admin'];
  const report = { p_id: NEW_ID, p_student_id: student(14), p_first_day: today(), p_last_day: today(), p_reason: 'Made up' };
  const WORDS = 'Secretwords';
  const answers = [
    await ask(parent, '/rest/v1/rpc/report_absence', 'POST', { ...report, p_reason: `${WORDS}\u0000` }),
    await ask(parent, '/rest/v1/rpc/report_absence', 'POST', { ...report, p_first_day: WORDS }),
    await ask(parent, '/rest/v1/rpc/report_absence', 'POST', { ...report, p_id: WORDS }),
    await ask(parent, '/rest/v1/rpc/report_absence', 'POST', { ...report, p_reason: WORDS.repeat(20) }),
    await ask(admin, '/rest/v1/announcements', 'POST', { id: NEW_ID, text: `${WORDS}\u0000` }),
    await ask(admin, '/rest/v1/announcements', 'POST', { id: NEW_ID, text: WORDS, class_ids: [WORDS] }),
    await ask(admin, '/rest/v1/students', 'POST', { full_name: WORDS.repeat(20), class_id: CLASS_1 }),
    await callFunction(admin, 'manage-people', { action: 'change', person_id: CHILDS_PARENT, details: { full_name: WORDS, email: 'parent12@example.com', phone: null } }),
  ];
  expect(answers.map(({ status }) => status)).toEqual([400, 400, 400, 400, 400, 400, 400, 409]);
  const written = ['db', 'rest', 'kong', 'edge_runtime'].map((part) => serverLog(since, part)).join('\n');
  expect(written).toContain('/rest/v1/rpc/report_absence'); // it is the right log
  expect([WORDS, 'parent12@example.com', 'Made up'].filter((words) => written.includes(words))).toEqual([]);
});

test('nothing about a login that is gone stays in the list of sign-ins', () => {
  const gone = people['a teacher of this class whose login was removed'].id;
  const about = (words: string) => Number(sql(`select count(*) from auth.audit_log_entries where payload::text like '%${words}%'`));
  expect(about(gone)).toBeGreaterThan(0);
  expect(about('wrong-removed@example.com')).toBeGreaterThan(0);
  sql(`update auth.audit_log_entries set created_at = now() - interval '31 days' where id = (select id from auth.audit_log_entries where payload::text like '%${KAREEM}%' limit 1)`);
  const kareem = about(KAREEM);
  sql('select private.forget_old_sign_ins()');
  expect([about(gone), about('wrong-removed@example.com')]).toEqual([0, 0]);
  expect(about(KAREEM)).toBe(kareem - 1); // only what is old
});
