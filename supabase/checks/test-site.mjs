// The rules and the nightly reset of the test site's database, on the running local stack:
// `npm run test-site:test`. The local database is made into a test site first, and back at the end.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { after, before, describe, test } from 'node:test';

import { setupSql } from '../../scripts/test-site-sql.mjs';
import { LOGINS, PASSWORD } from '../../src/features/test-site/logins.ts';
import { ask, secretKey, url } from './local.mjs';

const TEACHER = '00000000-0000-4000-8000-000000000002';
const ADMIN = '00000000-0000-4000-8000-000000000001';
const PARENT = '00000000-0000-4000-8000-000000000101';
const MARYAM = '00000000-0000-4000-8000-000000000003';
const YUSUF = '00000000-0000-4000-8000-000000000301';

/** As whoever looks after the database, or as the server that keeps the logins. */
const sql = (command, role = 'postgres') =>
  execFileSync(
    'docker',
    ['exec', '-i', '-e', 'PGPASSWORD=postgres', 'supabase_db_controlpad', 'psql', '-h', '127.0.0.1', '-U', role, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'],
    { input: command, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
  ).trim();
const refuses = (run, why) => assert.throws(run, ({ stderr }) => why.test(stderr));

const reset = () => sql('select test_site.reset()');
const everything = () => sql('select (select count(*) from public.students), (select count(*) from public.recitations), (select count(*) from auth.users)');
const signIn = (email) => ask('/auth/v1/token?grant_type=password', { email, password: PASSWORD });

/** A reset ends every visit, and the server that keeps the logins no longer takes an older token. */
const fresh = async (email) => (await signIn(email)).body.access_token;

/** Changes something the way the app does, and gives the status and the answer. */
async function change(token, method, path, body, key, prefer = 'return=representation') {
  const response = await fetch(`${url}${path}`, {
    method,
    headers: { ...(key ? { apikey: key } : { apikey: anyKey, authorization: `Bearer ${token}` }), 'content-type': 'application/json', prefer },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, text: await response.text() };
}
const anyKey = JSON.parse(execFileSync('npx', ['supabase', 'status', '--output', 'json'], { encoding: 'utf8' })).PUBLISHABLE_KEY;

/** Locks the sentence with the key of the local database, as was done once on the real test database. */
function localSeal() {
  const id = sql(`select vault.create_secret('This is the ControlPad test site.')`);
  const [secret, nonce] = JSON.parse(sql(`select json_build_array(secret, encode(nonce, 'base64')) from vault.secrets where id = '${id}'`));
  sql(`delete from vault.secrets where id = '${id}'`);
  return { id, secret, nonce };
}

after(() => {
  sql(`drop schema if exists test_site cascade;
    select cron.unschedule(jobid) from cron.job where jobname = 'reset-test-site'`);
  execFileSync('npx', ['supabase', 'db', 'reset'], { stdio: 'ignore' });
});

describe('on a database that is not the test site', () => {
  test('the setup refuses, and changes nothing', () => {
    // The senders' schedules, which the setup would take out, and all rules and tables of its own.
    const state = () =>
      sql(`select (select string_agg(jobname || schedule || command, ',' order by jobname) from cron.job),
        (select count(*) from pg_trigger), (select count(*) from pg_proc), (select count(*) from pg_class), to_regnamespace('test_site')`);
    const was = [everything(), state()];
    assert.match(was[1], /send-messages[\s\S]*send-texts/);
    refuses(() => sql(setupSql()), /not the database of the test site/);
    // Also with a program that goes on after a mistake.
    sql(`\\set ON_ERROR_STOP 0\n${setupSql()}`);
    assert.deepEqual([everything(), state()], was);
  });
});

describe('on the test site', () => {
  const tokens = {};
  before(async () => {
    sql(setupSql({ seal: localSeal() }));
    reset();
    for (const { label, email } of LOGINS) tokens[label] = (await signIn(email)).body.access_token;
  });

  test('all three logins work', () => {
    for (const { label } of LOGINS) assert.ok(tokens[label], label);
  });

  test('the reset brings back the made-up school', async () => {
    const was = everything();
    const admin = tokens['Try as admin'];
    const removed = await change(admin, 'DELETE', '/rest/v1/students?full_name=eq.Musa%20Example');
    const added = await change(admin, 'POST', '/rest/v1/classes', { name: 'A visitor was here' });
    assert.deepEqual([removed.status, added.status], [200, 201]);
    assert.notEqual(everything(), was);
    reset();
    assert.equal(everything(), was);
    assert.equal(sql(`select count(*) from public.classes`), '2');
    // A page that was open all night has to sign in again.
    assert.equal((await change(admin, 'GET', '/rest/v1/students?select=id')).status, 401);
    assert.equal((await signIn('admin@example.com')).status, 200);
  });

  test('the reset refuses as soon as somebody has a real email or phone number', () => {
    for (const real of [`update public.profiles set email = 'someone@gmail.com'`, `update public.profiles set phone = '+14135552368'`]) {
      const was = everything();
      // The rules would stop this, so they are off for a moment.
      sql(`alter table public.profiles disable trigger guard_profiles; ${real} where id = '${MARYAM}'`);
      refuses(reset, /real email or phone number/);
      assert.equal(everything(), was);
      sql(`update public.profiles set email = 'maryam@example.com', phone = null where id = '${MARYAM}'; alter table public.profiles enable trigger guard_profiles`);
    }
  });

  test('the reset refuses on another database, also when all of this were copied there', () => {
    const was = everything();
    const elsewhere = `create or replace function test_site.is_test_database() returns boolean language sql as 'select false'`;
    refuses(() => sql(`begin; ${elsewhere}; select test_site.reset()`), /not the database of the test site/);
    assert.equal(everything(), was);
  });

  test('the reset also clears the log of the logins, which has names and emails', () => {
    sql(`insert into auth.audit_log_entries (id, payload, created_at) values (gen_random_uuid(), '{"actor_username": "someone@example.com"}', now())`);
    reset();
    assert.equal(sql('select count(*) from auth.audit_log_entries'), '0');
  });

  test('it happens every night, and nothing is ever sent', () => {
    const jobs = () => sql(`select string_agg(jobname || ' ' || schedule, ', ' order by jobname) from cron.job`);
    assert.equal(jobs(), 'forget-old-messages 23 * * * *, forget-old-runs 0 8 * * *, forget-old-sign-ins 37 * * * *, reset-test-site 0 8 * * *');
    // A later migration could bring a sender's schedule back. The next reset takes it out.
    for (const name of ['send-messages', 'send-texts']) sql(`select cron.schedule('${name}', '* * * * *', 'select 1')`);
    reset();
    assert.equal(jobs(), 'forget-old-messages 23 * * * *, forget-old-runs 0 8 * * *, forget-old-sign-ins 37 * * * *, reset-test-site 0 8 * * *');
  });

  test('nobody can change or remove a login that everyone uses', async () => {
    const teacher = await fresh('kareem@example.com');
    assert.equal((await change(teacher, 'GET', '/auth/v1/user')).status, 200);
    for (const body of [{ password: 'something-else' }, { email: 'other@example.com' }]) {
      const { status, text } = await change(teacher, 'PUT', '/auth/v1/user', body);
      assert.ok(status >= 400, `${status} ${text}`);
    }
    for (const id of [TEACHER, ADMIN, PARENT]) {
      // What manage-people and delete-my-account do.
      assert.ok((await change(null, 'DELETE', `/auth/v1/admin/users/${id}`, undefined, secretKey)).status >= 400);
      assert.ok((await change(null, 'PUT', `/auth/v1/admin/users/${id}`, { ban_duration: '24h' }, secretKey)).status >= 400);
    }
    for (const { email } of LOGINS) assert.equal((await signIn(email)).status, 200);
  });

  test('nobody can add to a login that everyone uses', async () => {
    const teacher = await fresh('kareem@example.com');
    // This travels with every request, so a long one would lock everyone out.
    const note = await change(teacher, 'PUT', '/auth/v1/user', { data: { note: 'x'.repeat(6000) } });
    assert.equal(note.status, 500, note.text); // the database refused
    // A code from a phone that only this visitor has.
    const code = await change(teacher, 'POST', '/auth/v1/factors', { factor_type: 'totp', friendly_name: 'mine' });
    assert.ok(code.status >= 400, code.text);
    refuses(
      () => sql(`insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at) values (gen_random_uuid(), '${TEACHER}', 'totp', 'unverified', now(), now())`, 'supabase_auth_admin'),
      /shares this login/,
    );
    const { status, body } = await signIn('kareem@example.com');
    assert.equal(status, 200);
    assert.ok(body.access_token.length < 2000);
  });

  test('nobody can sign out the others who use the same login', async () => {
    const [mine, theirs] = [(await signIn('kareem@example.com')).body, (await signIn('kareem@example.com')).body];
    for (const scope of ['others', 'local', 'global']) {
      await change(mine.access_token, 'POST', `/auth/v1/logout?scope=${scope}`);
      assert.equal((await change(theirs.access_token, 'GET', '/auth/v1/user')).status, 200, scope);
    }
    assert.equal((await ask('/auth/v1/token?grant_type=refresh_token', { refresh_token: theirs.refresh_token })).status, 200);
  });

  test('an admin cannot take away what the shared logins need', async () => {
    const admin = await fresh('admin@example.com');
    for (const [method, path, body] of [
      ['PATCH', `/rest/v1/staff?profile_id=eq.${TEACHER}`, { is_active: false }],
      ['PATCH', `/rest/v1/staff?profile_id=eq.${ADMIN}`, { is_admin: false }],
      ['DELETE', `/rest/v1/staff?profile_id=eq.${TEACHER}`],
      ['DELETE', `/rest/v1/class_teachers?teacher_id=eq.${TEACHER}`],
      ['DELETE', `/rest/v1/guardians?profile_id=eq.${PARENT}`],
      ['DELETE', `/rest/v1/students?id=eq.${YUSUF}`],
      // The shared parent would become a teacher too, and "Try as parent" would open the teacher's view.
      ['POST', '/rest/v1/staff', { profile_id: PARENT, display_name: 'Someone', is_admin: false, is_active: true }],
      ['PATCH', `/rest/v1/staff?profile_id=eq.${MARYAM}`, { profile_id: PARENT }],
    ]) {
      const { status, text } = await change(admin, method, path, body);
      assert.ok(status >= 400 && /shares this login/.test(text), `${method} ${path}: ${status} ${text}`);
    }
  });

  test('an admin cannot save a time zone that does not exist, which would leave every page blank', async () => {
    const { status } = await change(await fresh('admin@example.com'), 'PATCH', '/rest/v1/school_settings?id=eq.true', { time_zone: 'Mars/Olympus_Mons' });
    assert.equal(status, 400);
  });

  test('an admin can still change everything else', async () => {
    const admin = await fresh('admin@example.com');
    // How the app saves someone who is on the staff already.
    const saved = await change(admin, 'POST', '/rest/v1/staff?on_conflict=profile_id', { profile_id: TEACHER, display_name: 'Ustadh Kareem', is_admin: false, is_active: true }, undefined, 'resolution=merge-duplicates');
    assert.ok([200, 201].includes(saved.status), saved.text);
    const made = await change(admin, 'POST', '/rest/v1/staff', { profile_id: '00000000-0000-4000-8000-000000000102', display_name: 'Someone', is_admin: false, is_active: true });
    assert.equal(made.status, 201, made.text);
    const off = await change(admin, 'PATCH', `/rest/v1/staff?profile_id=eq.${MARYAM}`, { is_active: false });
    const renamed = await change(admin, 'PATCH', `/rest/v1/staff?profile_id=eq.${TEACHER}`, { display_name: 'Ustadh K.' });
    const unlinked = await change(admin, 'DELETE', `/rest/v1/guardians?profile_id=eq.00000000-0000-4000-8000-000000000103`);
    for (const { status, text } of [off, renamed, unlinked]) assert.ok(status === 200 && text !== '[]', text);
  });

  test('only made-up people can be added', async () => {
    const add = (body) => change(null, 'POST', '/auth/v1/admin/users', body, secretKey).then(({ status }) => status);
    assert.equal(await add({ email: 'new.teacher@example.com', email_confirm: true }), 200);
    assert.ok((await add({ email: 'someone@gmail.com', email_confirm: true })) >= 400);
    assert.ok((await add({ email: 'someone@example.com.gmail.com', email_confirm: true })) >= 400);
    assert.ok((await add({ phone: '14135552368', phone_confirm: true })) >= 400);
    assert.equal(await add({ phone: '14135550199', phone_confirm: true }), 200);
  });

  test('nobody can make their own account, also when the server would let them', () => {
    // What the server does when sign-ups are on: a login that is not confirmed.
    const signUp = (columns, values) =>
      sql(`insert into auth.users (instance_id, id, aud, role, ${columns}) values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', ${values})`, 'supabase_auth_admin');
    refuses(() => signUp('email', `'stranger@example.com'`), /Only an admin can add people/);
    refuses(() => signUp('is_anonymous', 'true'), /Only an admin can add people/);
  });

  test('nobody can start the reset or look behind it over the internet', async () => {
    for (const { email } of LOGINS) {
      assert.equal((await change(await fresh(email), 'POST', '/rest/v1/rpc/reset', {})).status, 404);
    }
    for (const role of ['anon', 'authenticated', 'service_role']) {
      refuses(() => sql(`set role ${role}; select test_site.reset()`), /permission denied for schema test_site/);
    }
  });
});
