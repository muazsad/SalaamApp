// Manage, on the running local stack with the made-up school: `npm run people:test`. It runs the
// app's own code and the two Edge Functions, as an admin and as everyone who may not. Everything it
// adds is taken away again.
import { deleteMyAccount, getMe, getUserId, signOut } from '@/features/auth/api';
import { getParentHome } from '@/features/children/api';
import { TIME_ZONES } from '@/features/people/form';
import * as people from '@/features/people/api';
import type { NewPerson, Person } from '@/features/people/types';
import * as students from '@/features/students/api';
import { schoolToday } from '@/lib/dates';
import { newId } from '@/lib/newId';
import { endAgreement, getTexts, recordAgreement } from '@/features/texting/api';
import { ChangedMeanwhile } from '@/features/texting/problems';
import { supabase } from '@/lib/supabase';

import { asServer, forgetSent, inClass1, sent, signIn, startWatching, stopWatching, student } from './live';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publicKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const { realFetch } = globalThis as unknown as { realFetch: typeof fetch };

const ADMIN = '00000000-0000-4000-8000-000000000001';
const KAREEM = '00000000-0000-4000-8000-000000000002';
const MARYAM = '00000000-0000-4000-8000-000000000003';
const PARENT_10 = '00000000-0000-4000-8000-000000000110';
const HANA = '00000000-0000-4000-8000-000000000118'; // only has a phone number
const CLASS_1 = '00000000-0000-4000-8000-000000000201';
const CLASS_2 = '00000000-0000-4000-8000-000000000202';
const YUSUF = student(1);
const AISHA = student(2);
const MATH = '00000000-0000-4000-8000-000000000402';
const NEW_COURSE = newId();
const NEW_BREAK = newId();
const NEW_YORK = 'America/New_York';
const today = schoolToday(NEW_YORK);

const parentOf = (name: string, child_ids: string[], phone: string | null = null): NewPerson => ({
  details: { full_name: `${name} New`, email: `new-${name.toLowerCase()}@example.com`, phone },
  staff: null,
  child_ids,
});
const teacherOf = (name: string, class_ids: string[], is_admin = false): NewPerson => ({
  details: { full_name: `${name} New`, email: `new-${name.toLowerCase()}@example.com`, phone: null },
  staff: { display_name: `Ustadh ${name}`, is_admin, class_ids },
  child_ids: [],
});

const personNow = async (id: string) => (await people.getEveryone()).people.find((one) => one.id === id);
const detailsOf = ({ full_name, email, phone }: Person) => ({ full_name, email, phone });

/** Every login, person and setting, to see that nothing changed. */
const TABLES = ['profiles?order=id', 'staff?order=profile_id', 'class_teachers?order=class_id,teacher_id', 'guardians?order=profile_id,student_id', 'classes?order=id', 'students?order=id', 'courses?order=id', 'course_students?order=course_id,student_id', 'school_breaks?order=id', 'school_settings'];
type Login = { id: string; email: string; phone: string };
const logins = async () =>
  (await asServer<{ users: Login[] }>('/auth/v1/admin/users?per_page=500')).users
    .map(({ id, email, phone }) => ({ id, email, phone }))
    .sort((a, b) => a.id.localeCompare(b.id));
const everything = async () => [await logins(), ...(await Promise.all(TABLES.map((path) => asServer(`/rest/v1/${path}`))))];

let before: Awaited<ReturnType<typeof everything>>;
const removeLogin = (id: string) => realFetch(`${url}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: { apikey: process.env.LOCAL_SECRET_KEY ?? '' } });

beforeAll(async () => {
  // The first call to a function downloads the packages it needs.
  await Promise.all(['manage-people', 'delete-my-account'].map((name) => realFetch(`${url}/functions/v1/${name}`, { method: 'POST' })));
  await startWatching();
  before = await everything();
}, 60_000);
/** Everything a test added goes again, by its name. */
afterEach(async () => {
  for (const { id, email, phone } of await logins()) if (email.startsWith('new-') || phone.startsWith('141355509')) await removeLogin(id);
  await asServer('/rest/v1/students?full_name=like.*New', 'DELETE');
  await asServer('/rest/v1/course_students?course_id=eq.' + NEW_COURSE, 'DELETE');
  await asServer('/rest/v1/courses?name=like.New*', 'DELETE');
  await asServer('/rest/v1/classes?name=like.New*', 'DELETE');
  await asServer('/rest/v1/school_breaks?id=eq.' + NEW_BREAK, 'DELETE');
  expect(await everything()).toEqual(before);
});
afterAll(stopWatching);

test('an admin sets up a class, a teacher, two students and their parents, who then sign in', async () => {
  await signIn('admin@example.com');
  const classId = newId();
  await people.saveClass(classId, 'New class', { add: [], remove: [] });
  const teacher = await people.addPerson(teacherOf('Bashir', [classId]));
  const [amir, sara] = [newId(), newId()];
  await people.addStudent(amir, { full_name: 'Amir New', class_id: classId, schedule_id: null });
  await people.addStudent(amir, { full_name: 'Amir New', class_id: classId, schedule_id: null }); // Retry, after an answer got lost
  await people.addStudent(sara, { full_name: 'Sara New', class_id: classId, schedule_id: null });
  const mother = await people.addPerson(parentOf('Dina', [amir, sara], '+14135550901'));
  const father = await people.addPerson({ details: { full_name: 'Faris New', email: null, phone: '+14135550902' }, staff: null, child_ids: [amir] });

  const everyone = await people.getEveryone();
  expect(everyone.me).toBe(ADMIN);
  expect(everyone.students.filter(({ class_id }) => class_id === classId).map(({ id }) => id)).toEqual([amir, sara]);
  expect(everyone.people.find(({ id }) => id === teacher)?.staff).toEqual({ display_name: 'Ustadh Bashir', is_admin: false, is_active: true, class_ids: [classId] });
  expect(everyone.people.find(({ id }) => id === mother)).toMatchObject({ phone: '+14135550901', messages_on: false });
  expect(everyone.people.find(({ id }) => id === father)).toMatchObject({ email: null, child_ids: [amir] });

  await signIn('new-bashir@example.com');
  expect(await getMe(teacher)).toEqual({ fullName: 'Bashir New', email: 'new-bashir@example.com', staffName: 'Ustadh Bashir', isAdmin: false, isParent: false });
  const { classes } = await students.getSchool();
  expect(classes).toEqual([{ id: classId, name: 'New class' }]);
  expect((await students.getStudents([classId], today, NEW_YORK)).map(({ full_name }) => full_name)).toEqual(['Amir New', 'Sara New']);

  await signIn('new-dina@example.com');
  expect(await getMe(mother)).toMatchObject({ staffName: null, isAdmin: false, isParent: true });
  expect((await getParentHome()).children.map(({ id }) => id).sort()).toEqual([amir, sara].sort());
});

describe('everyone who is not an active admin is refused, whatever they send', () => {
  /** Straight to the server, as someone would who does not use the app. */
  async function send(name: string, options: RequestInit = {}, token?: string) {
    const headers = { apikey: publicKey, ...(token && { authorization: `Bearer ${token}` }) };
    const response = await realFetch(`${url}/functions/v1/${name}`, { method: 'POST', headers, ...options });
    return { status: response.status, body: await response.text() };
  }
  const bodies = (self: string) => [
    { action: 'add', ...teacherOf('Intruder', [CLASS_1], true) },
    { action: 'add', ...parentOf('Intruder', [YUSUF]) },
    { action: 'change', person_id: self, details: { full_name: 'Someone New', email: 'new-self@example.com', phone: null } },
    { action: 'change', person_id: ADMIN, details: { full_name: 'Someone New', email: 'new-admin@example.com', phone: null } },
    { action: 'remove', person_id: MARYAM },
    { action: 'remove', person_id: self },
    { action: 'make_me_admin', person_id: self },
    {},
    null,
  ].map((body) => JSON.stringify(body));

  /** The same through the database, past the functions. */
  async function tryTheDatabase(self: string) {
    // The database says no to what would add a row. What would change or delete one finds no row that it may touch.
    const isRefused = expect.objectContaining({ code: '42501' });
    const findsNothing = expect.objectContaining({ problem: 'not_found' });
    const none = { add: [], remove: [] };
    await expect(people.makeTeacher(self, { display_name: 'New admin', is_admin: true, is_active: true }, { is_admin: true }, none)).rejects.toEqual(isRefused);
    await expect(people.changeStaff(self, { is_admin: true }, none)).rejects.toEqual(findsNothing);
    await expect(people.saveClass(newId(), 'New class', none)).rejects.toEqual(isRefused);
    await expect(people.saveClass(CLASS_1, 'New name', none)).rejects.toEqual(isRefused);
    await expect(people.saveCourse(newId(), 'New course', none)).rejects.toEqual(isRefused);
    await expect(people.saveCourse(MATH, 'New name', none)).rejects.toEqual(isRefused);
    const [{ id: breakId }] = await asServer<{ id: string }[]>('/rest/v1/school_breaks');
    await expect(people.addBreak(NEW_BREAK, { name: 'New break', starts_on: today, ends_on: today })).rejects.toEqual(isRefused);
    await expect(people.changeBreak(breakId, { name: 'New name' })).rejects.toEqual(findsNothing);
    await expect(people.deleteBreak(breakId)).rejects.toEqual(findsNothing);
    await expect(people.saveChildren(self, { add: [student(5)], remove: [] })).rejects.toEqual(isRefused);
    await people.saveChildren(HANA, { add: [], remove: [student(2)] }); // finds nothing either, and does not say so
    await expect(people.addStudent(newId(), { full_name: 'Someone New', class_id: CLASS_1, schedule_id: null })).rejects.toEqual(isRefused);
    await expect(people.changeStudent(YUSUF, { full_name: 'Someone New', class_id: CLASS_2 })).rejects.toEqual(findsNothing);
    await expect(people.setLeft(YUSUF, today)).rejects.toEqual(findsNothing);
    await expect(people.deleteStudent(YUSUF)).rejects.toEqual(findsNothing);
    await expect(people.saveSettings({ school_name: 'New', time_zone: NEW_YORK, school_days: [], daily_message_at: '01:00', absence_alert_minutes: 2, study_days_per_year: 1 })).rejects.toEqual(findsNothing);
    // The names and emails of others cannot even be written to directly.
    expect((await supabase.from('profiles').update({ full_name: 'Someone New' }).eq('id', self)).error?.code).toBe('42501');
  }

  test.each([
    ['a teacher', 'kareem@example.com', KAREEM],
    ['a parent', 'parent10@example.com', PARENT_10],
  ])('%s', async (_who, email, id) => {
    await signIn(email);
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    for (const body of bodies(id)) expect(await send('manage-people', { body }, token)).toEqual({ status: 403, body: '{"problem":"not_admin"}' });
    await tryTheDatabase(id);
  });

  test('an admin made inactive, who is signed out and signs in again', async () => {
    await signIn('admin@example.com');
    await people.addPerson(teacherOf('Former', [], true));
    await signIn('new-former@example.com');
    const id = (await getUserId()) ?? '';
    expect((await people.getEveryone()).people.length).toBeGreaterThan(20);
    await asServer(`/rest/v1/staff?profile_id=eq.${id}`, 'PATCH', { is_active: false });
    await expect(people.getEveryone()).rejects.toMatchObject({ code: 'PT401' });
    await signIn('new-former@example.com');
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    for (const body of bodies(id)) expect(await send('manage-people', { body }, token)).toEqual({ status: 403, body: '{"problem":"not_admin"}' });
    await tryTheDatabase(id);
    await expect(people.getEveryone()).rejects.toMatchObject({ code: 'PGRST116' }); // there is no school for them any more
    const ids = async (table: 'profiles' | 'classes' | 'students' | 'courses') => (await supabase.from(table).select('id')).data?.map((row) => row.id);
    expect(await ids('profiles')).toEqual([id]); // only themselves
    expect(await Promise.all([ids('classes'), ids('students'), ids('courses')])).toEqual([[], [], []]);
  });

  test('someone signed out, and someone with a made-up token', async () => {
    await signOut();
    const body = bodies(ADMIN)[0];
    const part = (value: object) => btoa(JSON.stringify(value)).replace(/=/g, '');
    const madeUp = `${part({ alg: 'none', typ: 'JWT' })}.${part({ sub: ADMIN, role: 'authenticated', exp: 9999999999 })}.`;
    for (const name of ['manage-people', 'delete-my-account']) {
      for (const answer of [
        await send(name, { body }),
        await send(name, { body, headers: {} }),
        await send(name, { method: 'GET' }),
        await send(name, { body }, madeUp),
        await send(name, { body }, publicKey),
      ]) {
        expect(answer.status).toBe(401);
        expect(answer.body).not.toContain('Example');
      }
    }
    await expect(people.getEveryone()).rejects.toThrow('Nobody is signed in.');
  });

  test('an admin who sends nonsense', async () => {
    await signIn('admin@example.com');
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    const { details } = parentOf('Wrong', []);
    for (const body of [
      'not json',
      ...[
        null,
        {},
        { action: 'add', ...parentOf('Wrong', []) }, // neither staff nor a parent
        { action: 'add', ...teacherOf('Wrong', []), details: { ...details, email: null, phone: '+14135550903' } }, // staff who cannot sign in
        { action: 'add', ...parentOf('Wrong', [YUSUF], '4135550903') },
        { action: 'add', ...parentOf('Wrong', [YUSUF]), details: { ...details, email: 'wrong' } },
        { action: 'add', ...parentOf('Wrong', [YUSUF]), details: { ...details, full_name: '  ' } },
        { action: 'add', ...parentOf('Wrong', [YUSUF]), details: { ...details, agreed_on: '2026-01-01' } }, // nobody agrees for someone else
        { action: 'change', person_id: PARENT_10, details: { full_name: 'Someone New', email: null, phone: null } },
        { action: 'remove', person_id: 'everyone' },
      ].map((one) => JSON.stringify(one)),
    ]) {
      expect(await send('manage-people', { body }, token)).toEqual({ status: 400, body: '{"problem":"invalid"}' });
    }
  });
});

describe('adding someone', () => {
  beforeEach(() => signIn('admin@example.com'));

  test('a row that fails takes the login with it', async () => {
    await expect(people.addPerson(teacherOf('Half', [CLASS_1, newId()]))).rejects.toMatchObject({ problem: 'not_found' });
    await expect(people.addPerson(parentOf('Half', [newId()]))).rejects.toMatchObject({ problem: 'not_found' });
    await expect(people.addPerson(parentOf('Half', [YUSUF], '+14135550101'))).rejects.toMatchObject({ problem: 'phone_taken' });
    expect(await everything()).toEqual(before);
  });

  test('an email or a phone number belongs to one person', async () => {
    const twin = parentOf('Twin', [YUSUF]);
    await expect(people.addPerson({ ...twin, details: { ...twin.details, email: 'Kareem@Example.com' } })).rejects.toMatchObject({ problem: 'email_taken' });
    await expect(people.addPerson({ ...twin, details: { ...twin.details, email: null, phone: '+14135550118' } })).rejects.toMatchObject({ problem: 'phone_taken' });
    // The same person twice at once, such as a double tap.
    const both = await Promise.allSettled([people.addPerson(twin), people.addPerson(twin)]);
    expect(both.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((await people.getEveryone()).people.filter(({ email }) => email === twin.details.email)).toHaveLength(1);
  });

  test('a login left over from a try that was cut off does not stand in the way', async () => {
    const { id } = await asServer<Login>('/auth/v1/admin/users', 'POST', { email: 'new-late@example.com', email_confirm: true });
    const added = await people.addPerson(parentOf('Late', [YUSUF]));
    expect(added).not.toBe(id);
    expect((await logins()).filter(({ email }) => email === 'new-late@example.com')).toHaveLength(1);
  });

  test('a student added to a class that is gone, or a class whose name is taken, is refused', async () => {
    await expect(people.addStudent(newId(), { full_name: 'Lost New', class_id: newId(), schedule_id: null })).rejects.toMatchObject({ problem: 'not_found' });
    await expect(people.saveClass(newId(), 'Class 1', { add: [], remove: [] })).rejects.toMatchObject({ problem: 'name_taken' });
  });
});

describe('changing someone', () => {
  test('a new email moves the login to it, and signs out whoever used the old one', async () => {
    await signIn('admin@example.com');
    const id = await people.addPerson(parentOf('Mover', [YUSUF]));
    // Another phone, which stays signed in with the old email.
    const { email_otp } = await asServer<{ email_otp: string }>('/auth/v1/admin/generate_link', 'POST', { type: 'magiclink', email: 'new-mover@example.com' });
    const phone = (path: string, body: object) =>
      realFetch(`${url}/auth/v1/${path}`, { method: 'POST', headers: { apikey: publicKey }, body: JSON.stringify(body) }).then((answer) => answer.json());
    const { refresh_token } = await phone('verify', { type: 'email', email: 'new-mover@example.com', token: email_otp });
    const stillIn = await phone('token?grant_type=refresh_token', { refresh_token });
    expect(stillIn.refresh_token).toEqual(expect.any(String));
    await people.changeDetails(id, { full_name: 'Renamed New', email: 'new-moved@example.com', phone: null });
    expect(await personNow(id)).toMatchObject({ full_name: 'Renamed New', email: 'new-moved@example.com', child_ids: [YUSUF] });
    expect((await logins()).find((one) => one.id === id)?.email).toBe('new-moved@example.com');
    expect(await phone('token?grant_type=refresh_token', { refresh_token: stillIn.refresh_token })).toMatchObject({ code: 400 });
    await signIn('new-moved@example.com');
    expect(await getUserId()).toBe(id);
  });

  test('what cannot be saved changes nothing', async () => {
    await signIn('admin@example.com');
    const id = await people.addPerson(parentOf('Stays', [YUSUF], '+14135550904'));
    const person = await personNow(id);
    const details = detailsOf(person!);
    const loginsBefore = await logins();
    await expect(people.changeDetails(id, { ...details, full_name: 'X New', email: 'kareem@example.com' })).rejects.toMatchObject({ problem: 'email_taken' });
    await expect(people.changeDetails(id, { ...details, full_name: 'X New', phone: '+14135550118' })).rejects.toMatchObject({ problem: 'phone_taken' });
    await expect(people.changeDetails(id, { ...details, full_name: 'X New', email: null })).rejects.toMatchObject({ problem: 'email_needed' });
    await expect(people.changeDetails(newId(), details)).rejects.toMatchObject({ problem: 'not_found' });
    // An email of a login without a person: only the last step fails, so the first is put back.
    await asServer('/auth/v1/admin/users', 'POST', { email: 'new-loose@example.com', email_confirm: true });
    await expect(people.changeDetails(id, { ...details, full_name: 'X New', email: 'new-loose@example.com' })).rejects.toMatchObject({ problem: 'failed' });
    expect(await personNow(id)).toEqual(person);
    expect((await logins()).filter(({ email }) => email !== 'new-loose@example.com')).toEqual(loginsBefore);
  });

  test('an agreement to be texted counts for one number only', async () => {
    await signIn('admin@example.com');
    const id = await people.addPerson(parentOf('Texts', [YUSUF], '+14135550905'));
    const agreed = async () => {
      const { agreement } = await getTexts(id);
      return agreement && (agreement.ended_by ?? 'holds');
    };
    expect(await agreed()).toBeNull();
    const row = { agreed_on: '2026-12-01', how: 'later_form', wording: 'Made-up 1' } as const;
    await expect(recordAgreement(newId(), id, '+14135550904', row)).rejects.toBeInstanceOf(ChangedMeanwhile); // another number than the one on the screen
    const agreement = newId();
    await recordAgreement(agreement, id, '+14135550905', row);
    await recordAgreement(agreement, id, '+14135550905', row); // sent again, because no answer came
    expect((await getTexts(id)).agreement).toMatchObject({ id: agreement, ...row, confirmation: 'waiting', ended_by: null });
    const details = { full_name: 'Texts New', email: 'new-texts@example.com', phone: '+14135550905' };
    await people.changeDetails(id, { ...details, full_name: 'Texted New' });
    expect(await agreed()).toBe('holds');
    await people.changeDetails(id, { ...details, phone: '+14135550906' });
    expect(await agreed()).toBe('new_number');

    const second = newId();
    await recordAgreement(second, id, '+14135550906', row);
    await endAgreement(second);
    expect(await agreed()).toBe('school');
  });

  test('a parent with only a phone number gets a new one, then an email to sign in with', async () => {
    await signIn('admin@example.com');
    const id = await people.addPerson({ details: { full_name: 'Phone New', email: null, phone: '+14135550907' }, staff: null, child_ids: [YUSUF] });
    await people.changeDetails(id, { full_name: 'Phone New', email: null, phone: '+14135550908' });
    expect((await logins()).find((one) => one.id === id)?.phone).toBe('14135550908');
    await people.changeDetails(id, { full_name: 'Phone New', email: 'new-phone@example.com', phone: '+14135550908' });
    await signIn('new-phone@example.com');
    expect((await getParentHome()).children.map((child) => child.id)).toEqual([YUSUF]);
  });

  test('someone can be a teacher and a parent, whichever came first', async () => {
    await signIn('admin@example.com');
    const parent = await people.addPerson(parentOf('Both', [YUSUF]));
    await people.makeTeacher(parent, { display_name: 'Ustadh Both', is_admin: false, is_active: true }, { display_name: 'Ustadh Both' }, { add: [CLASS_2], remove: [] });
    const teacher = await people.addPerson(teacherOf('Other', [CLASS_1, CLASS_2]));
    await people.saveChildren(teacher, { add: [YUSUF, student(12)], remove: [] });
    await people.saveChildren(teacher, { add: [], remove: [student(12)] });
    await people.changeStaff(teacher, {}, { add: [], remove: [CLASS_1] });
    for (const [id, email] of [[parent, 'new-both@example.com'], [teacher, 'new-other@example.com']]) {
      await signIn(email);
      expect(await getMe(id)).toMatchObject({ isParent: true, isAdmin: false, staffName: expect.stringMatching(/^Ustadh/) });
      expect((await students.getSchool()).classes.map(({ name }) => name)).toEqual(['Class 2']);
      expect((await getParentHome()).children.map((child) => child.id)).toEqual([YUSUF]);
    }
  });
});

describe('the last admin', () => {
  const none = { add: [], remove: [] };

  test('cannot be removed, made inactive or made an ordinary teacher', async () => {
    await signIn('admin@example.com');
    await expect(people.removePerson(ADMIN)).rejects.toMatchObject({ problem: 'last_admin' });
    await expect(deleteMyAccount()).rejects.toMatchObject({ problem: 'last_admin' });
    await expect(people.changeStaff(ADMIN, { is_admin: false }, none)).rejects.toMatchObject({ problem: 'last_admin' });
    await expect(people.changeStaff(ADMIN, { is_active: false }, none)).rejects.toMatchObject({ problem: 'last_admin' });
  });

  test('is still there when all admins leave at the same moment', async () => {
    await signIn('admin@example.com');
    const second = await people.addPerson(teacherOf('Second', [], true));
    const third = await people.addPerson(teacherOf('Third', [], true));
    // As the server, because one phone is signed in as one person. The rule in the database is the same.
    await asServer(`/rest/v1/staff?profile_id=eq.${ADMIN}`, 'PATCH', { is_admin: false }); // two are left
    try {
      const answers = await Promise.all([removeLogin(second), removeLogin(third)]);
      expect(answers.map(({ ok }) => ok).sort()).toEqual([false, true]);
      expect(await asServer('/rest/v1/staff?is_admin=is.true&is_active=is.true')).toHaveLength(1);
    } finally {
      await asServer(`/rest/v1/staff?profile_id=eq.${ADMIN}`, 'PATCH', { is_admin: true });
    }
  });
});

describe('leaving', () => {
  const recitations = () => asServer<{ recorded_by: string | null }[]>(`/rest/v1/recitations?student_id=eq.${YUSUF}&select=id,recorded_by&order=id`);

  test('a teacher who is removed cannot come back in, and what they recorded stays', async () => {
    await signIn('admin@example.com');
    const id = await people.addPerson(teacherOf('Leaver', [CLASS_1]));
    const kept = await recitations();
    const [one] = await asServer<{ id: string }[]>(`/rest/v1/recitations?student_id=eq.${YUSUF}&select=id&limit=1`);
    await asServer(`/rest/v1/recitations?id=eq.${one.id}`, 'PATCH', { recorded_by: id });
    await people.removePerson(id);
    await people.removePerson(id); // Retry, after an answer got lost
    const now = await recitations();
    expect(now).toHaveLength(kept.length);
    expect(now.filter(({ recorded_by }) => recorded_by === null)).toHaveLength(1);
    await asServer(`/rest/v1/recitations?id=eq.${one.id}`, 'PATCH', { recorded_by: KAREEM });
    expect((await logins()).map((login) => login.id)).not.toContain(id);
  });

  test('a teacher who is no longer active can delete their own account', async () => {
    await signIn('admin@example.com');
    const id = await people.addPerson(teacherOf('Resting', [CLASS_1]));
    await asServer(`/rest/v1/staff?profile_id=eq.${id}`, 'PATCH', { is_active: false });
    await signIn('new-resting@example.com');
    await deleteMyAccount();
    await signOut();
    expect(await asServer(`/rest/v1/profiles?id=eq.${id}`)).toEqual([]);
    expect((await logins()).map((login) => login.id)).not.toContain(id);
  });

  test('a parent deletes their own account, and only that', async () => {
    await signIn('admin@example.com');
    const id = await people.addPerson(parentOf('Gone', [YUSUF, student(12)]));
    const kept = await recitations();
    await signIn('new-gone@example.com');
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    await supabase.rpc('register_push_token', { p_token: 'new-phone' });
    // Naming someone else changes nothing: it takes no input.
    const answer = await realFetch(`${url}/functions/v1/delete-my-account`, {
      method: 'POST',
      headers: { apikey: publicKey, authorization: `Bearer ${token}` },
      body: JSON.stringify({ person_id: KAREEM }),
    });
    expect([answer.status, await answer.json()]).toEqual([200, { person_id: id }]);
    await deleteMyAccount(); // Retry, after an answer got lost
    expect(await getMe(id)).toBeNull(); // the token still counts for a while, and opens nothing
    expect((await supabase.from('students').select('id')).data).toEqual([]);
    await signOut();
    expect(await getUserId()).toBeNull();
    for (const table of ['profiles?id', 'guardians?profile_id', 'push_tokens?profile_id', 'messages?profile_id']) {
      expect(await asServer(`/rest/v1/${table}=eq.${id}`)).toEqual([]);
    }
    expect(await recitations()).toEqual(kept);
  });

  test('a student moves, leaves, comes back, and is deleted with every record', async () => {
    await signIn('admin@example.com');
    const id = newId();
    await people.addStudent(id, { full_name: 'Tariq New', class_id: CLASS_1, schedule_id: null });
    await people.changeStudent(id, { full_name: 'Tarik New', class_id: CLASS_2 });
    await students.saveSetup(id, today, { setup: { lines_per_page: 15, print_name: null, current_juz: 2, surah_order: 'forward' }, changes: {}, finished: [1], notFinished: [] });
    await asServer('/rest/v1/attendance', 'POST', { student_id: id, day: today, status: 'present' });
    await asServer('/rest/v1/recitations', 'POST', { student_id: id, day: today, kind: 'juz_test', juz: 1, quarters: [1], result: 'good' });
    const parent = await people.addPerson(parentOf('Tariqparent', [id]));

    await people.setLeft(id, today);
    await signIn('maryam@example.com');
    expect((await students.getStudents([CLASS_2], today, NEW_YORK)).map((one) => one.id)).not.toContain(id);
    await expect(people.deleteStudent(id)).rejects.toMatchObject({ problem: 'not_found' });
    await signIn('admin@example.com');
    await people.setLeft(id, null);
    expect((await students.getStudents([CLASS_2], today, NEW_YORK)).find((one) => one.id === id)?.full_name).toBe('Tarik New');

    await people.deleteStudent(id);
    for (const table of ['student_setup', 'finished_juz', 'attendance', 'recitations', 'guardians']) {
      expect(await asServer(`/rest/v1/${table}?student_id=eq.${id}`)).toEqual([]);
    }
    expect((await personNow(parent))?.child_ids).toEqual([]);
    await expect(people.setLeft(id, today)).rejects.toMatchObject({ problem: 'not_found' });
  });
});

test('a change from an older page leaves what someone else changed meanwhile', async () => {
  await signIn('admin@example.com');
  const none = { add: [], remove: [] };
  const id = newId();
  await people.addStudent(id, { full_name: 'Tariq New', class_id: CLASS_1, schedule_id: null });
  await people.changeStudent(id, { class_id: CLASS_2 });
  await people.changeStudent(id, { full_name: 'Tarik New' });
  expect((await people.getEveryone()).students.find((one) => one.id === id)).toMatchObject({ full_name: 'Tarik New', class_id: CLASS_2 });

  const teacher = await people.addPerson(teacherOf('Older', [CLASS_1], true));
  await people.changeStaff(teacher, { is_admin: false }, none);
  await people.changeStaff(teacher, { display_name: 'Ustadh New' }, none);
  await people.changeDetails(teacher, { email: 'new-address@example.com' });
  await people.changeDetails(teacher, { full_name: 'Renamed New' });
  expect(await personNow(teacher)).toMatchObject({
    full_name: 'Renamed New',
    email: 'new-address@example.com',
    staff: { display_name: 'Ustadh New', is_admin: false, is_active: true, class_ids: [CLASS_1] },
  });

  // Made a teacher and an admin by someone else, after the page about a parent was opened.
  const parent = await people.addPerson(parentOf('Twice', [YUSUF]));
  await people.makeTeacher(parent, { display_name: 'Ustadh First', is_admin: true, is_active: true }, { display_name: 'Ustadh First', is_admin: true }, { add: [CLASS_1], remove: [] });
  await people.makeTeacher(parent, { display_name: 'Ustadh Second', is_admin: false, is_active: true }, { display_name: 'Ustadh Second' }, { add: [CLASS_2], remove: [] });
  const { staff } = (await personNow(parent))!;
  expect({ ...staff, class_ids: staff?.class_ids.sort() }).toEqual({ display_name: 'Ustadh Second', is_admin: true, is_active: true, class_ids: [CLASS_1, CLASS_2] });

  const { settings } = await people.getEveryone();
  try {
    await people.saveSettings({ absence_alert_minutes: 45 });
    await people.saveSettings({ study_days_per_year: 150 });
    expect((await people.getEveryone()).settings).toEqual({ ...settings, absence_alert_minutes: 45, study_days_per_year: 150 });
  } finally {
    await people.saveSettings(settings);
  }
});

test('a class gets a teacher from a page that is older than its new name', async () => {
  await signIn('admin@example.com');
  const id = newId();
  const nameNow = async () => (await people.getEveryone()).classes.find((one) => one.id === id)?.name;
  await people.saveClass(id, 'New class', { add: [], remove: [] });
  await people.saveClass(id, 'New name', { add: [], remove: [] });
  await people.saveClass(id, null, { add: [KAREEM], remove: [] });
  expect(await nameNow()).toBe('New name');
  expect((await personNow(KAREEM))?.staff?.class_ids).toContain(id);
  await people.saveClass(id, null, { add: [], remove: [KAREEM] });
  expect((await personNow(KAREEM))?.staff?.class_ids).not.toContain(id);
});

test('a school class is added, renamed, and given to other students', async () => {
  await signIn('admin@example.com');
  const course = async () => (await people.getEveryone()).courses.find(({ id }) => id === NEW_COURSE);
  await people.saveCourse(NEW_COURSE, 'New course', { add: inClass1, remove: [] });
  await people.saveCourse(NEW_COURSE, 'New course', { add: inClass1, remove: [] }); // Retry, after an answer got lost
  expect({ ...(await course()), student_ids: [...(await course())!.student_ids].sort() }).toEqual({ id: NEW_COURSE, name: 'New course', student_ids: inClass1 });
  await people.saveCourse(NEW_COURSE, 'New name', { add: [student(11)], remove: inClass1 });
  expect(await course()).toEqual({ id: NEW_COURSE, name: 'New name', student_ids: [student(11)] });
  await people.saveCourse(NEW_COURSE, null, { add: [student(12)], remove: [student(11)] }); // from a page that is older than the new name
  expect(await course()).toEqual({ id: NEW_COURSE, name: 'New name', student_ids: [student(12)] });
  await expect(people.saveCourse(newId(), ' math', { add: [], remove: [] })).rejects.toMatchObject({ problem: 'name_taken' });
  await expect(people.saveCourse(newId(), 'Math', { add: [], remove: [] })).rejects.toMatchObject({ problem: 'name_taken' });
  await expect(people.saveCourse(NEW_COURSE, 'New name', { add: [newId()], remove: [] })).rejects.toMatchObject({ problem: 'not_found' });
});

test('an admin changes the school settings, and they come back as they were saved', async () => {
  await signIn('admin@example.com');
  const { settings } = await people.getEveryone();
  const changed = { school_name: 'New school', time_zone: 'America/Chicago', school_days: [1, 7], starts_at: '09:15:00', daily_message_at: '16:45:00', absence_alert_minutes: 30, study_days_per_year: 180 };
  try {
    await people.saveSettings(changed);
    expect((await people.getEveryone()).settings).toEqual(changed);
    expect(await students.getSchool()).toMatchObject({ time_zone: 'America/Chicago', school_days: [1, 7], study_days_per_year: 180 });
    // Every zone that the app offers is one that the database takes.
    for (const { zone } of TIME_ZONES) await people.saveSettings({ ...changed, time_zone: zone });
  } finally {
    await people.saveSettings(settings);
  }
});

test('phones that get messages are counted without sending their addresses', async () => {
  await asServer('/rest/v1/push_tokens', 'POST', { token: 'new-secret-token', profile_id: PARENT_10 });
  try {
    await signIn('admin@example.com');
    forgetSent();
    const { people: all } = await people.getEveryone();
    expect(all.filter(({ messages_on }) => messages_on).map(({ id }) => id)).toEqual([PARENT_10]);
    expect(JSON.stringify(sent)).not.toContain('new-secret-token');
  } finally {
    await asServer('/rest/v1/push_tokens?token=eq.new-secret-token', 'DELETE');
  }
});

test('an admin adds a schedule once, puts students on it, and deletes it', async () => {
  await signIn('admin@example.com');
  const id = newId();
  const now = async () => {
    const { schedules, students } = await people.getEveryone();
    return [schedules.find((one) => one.id === id), students.filter(({ schedule_id }) => schedule_id === id).map((one) => one.id).sort()];
  };
  const row = { name: 'New schedule', days: [1, 2], starts_at: '10:15:00' };
  await people.addSchedule(id, row);
  await people.changeSchedule(id, { days: [1, 2, 3] }); // someone else, before Retry
  await people.addSchedule(id, row); // Retry, after an answer got lost
  await people.addSchedule(id, { ...row, name: 'Corrected' }, { name: 'Corrected' });
  await people.saveOnSchedule(id, { add: [YUSUF, AISHA], remove: [] });
  expect(await now()).toEqual([{ id, name: 'Corrected', days: [1, 2, 3], starts_at: '10:15:00' }, [YUSUF, AISHA]]);

  // Someone else moves Yusuf to another schedule while this page still shows them together.
  const { schedules } = await people.getEveryone();
  const other = schedules.find(({ name }) => name === 'Quran only')!.id;
  await people.changeStudent(YUSUF, { schedule_id: other });
  await people.saveOnSchedule(id, { add: [], remove: [YUSUF, AISHA] });
  const { students } = await people.getEveryone();
  expect(students.filter((one) => [YUSUF, AISHA].includes(one.id)).map(({ schedule_id }) => schedule_id).sort()).toEqual([other, null]);
  await people.changeStudent(YUSUF, { schedule_id: id });

  await expect(people.changeSchedule(id, { name: ' QURAN only' })).rejects.toMatchObject({ problem: 'name_taken' });
  await expect(people.changeSchedule(id, { days: [] })).rejects.toMatchObject({ problem: 'invalid' });
  await expect(people.changeStudent(YUSUF, { schedule_id: newId() })).rejects.toMatchObject({ problem: 'not_found' });
  await people.deleteSchedule(id);
  expect(await now()).toEqual([undefined, []]);
  expect((await people.getEveryone()).students.find((one) => one.id === YUSUF)).toMatchObject({ schedule_id: null, full_name: 'Yusuf Example' });
  await expect(people.changeSchedule(id, { name: 'Gone' })).rejects.toMatchObject({ problem: 'not_found' });

  await signIn('kareem@example.com');
  await expect(people.addSchedule(newId(), row)).rejects.toMatchObject({ code: '42501' });
  await expect(people.saveOnSchedule(other, { add: [YUSUF], remove: [] })).resolves.toBeUndefined(); // changes nothing
  await signIn('admin@example.com');
  expect((await people.getEveryone()).students.find((one) => one.id === YUSUF)?.schedule_id).toBeNull();
});

test('an admin adds a break once, changes only what was changed on the page, and deletes it', async () => {
  await signIn('admin@example.com');
  const now = async () => (await people.getEveryone()).breaks.find(({ id }) => id === NEW_BREAK);
  const row = { name: 'New break', starts_on: '2027-03-01', ends_on: '2027-03-05' };
  await people.addBreak(NEW_BREAK, row, {});
  await people.changeBreak(NEW_BREAK, { ends_on: '2027-03-06' }); // someone else, before Retry
  await people.addBreak(NEW_BREAK, row, {}); // Retry, after an answer got lost
  expect(await now()).toEqual({ id: NEW_BREAK, ...row, ends_on: '2027-03-06' });
  await people.addBreak(NEW_BREAK, { ...row, name: 'Corrected' }, { name: 'Corrected' }); // and with a correction
  expect(await now()).toEqual({ id: NEW_BREAK, name: 'Corrected', starts_on: '2027-03-01', ends_on: '2027-03-06' });
  await people.changeBreak(NEW_BREAK, { name: 'New name' }); // from a page that is older than the new last day
  expect(await now()).toEqual({ id: NEW_BREAK, name: 'New name', starts_on: '2027-03-01', ends_on: '2027-03-06' });
  await people.changeBreak(NEW_BREAK, {});
  await expect(people.changeBreak(NEW_BREAK, { starts_on: '2027-03-07' })).rejects.toMatchObject({ problem: 'invalid' });
  await expect(people.addBreak(newId(), { ...row, ends_on: '2029-03-05' }, {})).rejects.toMatchObject({ problem: 'invalid' });
  await people.deleteBreak(NEW_BREAK);
  expect(await now()).toBeUndefined();
  await expect(people.changeBreak(NEW_BREAK, { name: 'New name' })).rejects.toMatchObject({ problem: 'not_found' });
});

test('an admin posts an announcement once, corrects it, and deletes it', async () => {
  await signIn('admin@example.com');
  const id = newId();
  const now = async () => (await people.getEveryone()).announcements.find((one) => one.id === id);
  const row = { text: 'Made-up news', class_ids: null };
  await people.addAnnouncement(id, row);
  expect((await people.getEveryone()).announcements[0]).toEqual({ id, ...row, posted_on: expect.stringMatching(/^\d{4}-\d\d-\d\d$/) });
  await people.changeAnnouncement(id, { text: 'Newer news' }); // someone else, before Retry
  await people.addAnnouncement(id, { ...row, class_ids: [CLASS_2] }, { class_ids: [CLASS_2] });
  expect(await now()).toMatchObject({ text: 'Newer news', class_ids: [CLASS_2] });
  await expect(people.changeAnnouncement(id, { class_ids: [] })).rejects.toMatchObject({ problem: 'invalid' });
  await signIn('kareem@example.com');
  await expect(people.addAnnouncement(newId(), row)).rejects.toMatchObject({ code: '42501' });
  await expect(people.changeAnnouncement(id, { text: 'Mine' })).rejects.toMatchObject({ problem: 'not_found' });
  await signIn('admin@example.com');
  await people.deleteAnnouncement(id);
  expect(await now()).toBeUndefined();
});
