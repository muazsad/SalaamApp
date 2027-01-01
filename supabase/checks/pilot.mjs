// Checks the commands that docs/pilot gives for the school's own database, on the local one: the look at the set-up, the
// records for the book, closing the app, a lost phone, switching texting on and off, and a backup that is put back. Run it with `npm run pilot:test` after
// `npx supabase db reset`. It starts the local database again, and puts back what was there.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { ask, secretKey, signIn, url } from './local.mjs';

const guide = readFileSync('docs/pilot/setup.md', 'utf8');
const folder = mkdtempSync(join(tmpdir(), 'pilot-'));
after(() => rmSync(folder, { recursive: true, force: true }));

/** Runs a command as the guide has it, but on the local database. Fails when the guide does not have it any more. */
function supabase(...args) {
  const written = `npx supabase ${args.map((arg) => (arg.includes(' ') ? `"${arg}"` : arg)).join(' ')}`;
  assert.ok(guide.includes(written.replace(`${folder}/`, '')), `The guide does not have: ${written}`);
  const here = args.filter((arg) => arg !== '--remote=$REF');
  const { status, stdout, stderr } = spawnSync('npx', ['supabase', ...here, '--agent', 'no'], { encoding: 'utf8' });
  assert.equal(status, 0, stderr);
  return stdout;
}
const psql = (sql) => execFileSync('docker', ['exec', '-i', 'supabase_db_controlpad', 'psql', '-U', 'postgres', '-At', '-1', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8', maxBuffer: 1e8 });
const look = () => supabase('db', 'query', '--remote=$REF', '--read-only', '-f', 'supabase/real/check.sql');

/** A fingerprint of every table that belongs to the school or to its logins. */
const everything = () =>
  psql(`select string_agg(name || ' ' || md5(xml::text), chr(10) order by name) from (
    select relname as name, query_to_xml(format('select * from %I.%I t order by t::text', nspname, relname), true, false, '') as xml
    from pg_class join pg_namespace n on n.oid = relnamespace
    where relkind = 'r' and (nspname = 'public' or (nspname = 'auth' and relname in ('users', 'identities')))
  ) all_tables`);

test('the look at the set-up finds made-up data, and nothing else, in the made-up school', () => {
  const answer = look();
  assert.match(answer, /NO +│ There is no made-up data/);
  assert.equal(answer.match(/│ NO /g).length, 1, answer);
  assert.equal(answer.match(/│ yes /g).length, 5, answer);
  assert.match(answer, /Messages to phones +│ off/);
  assert.match(answer, /Texts to parents +│ off/);
});

test('the records for the book hold every lesson, and neither a mistake count nor a reason', () => {
  const [from, lessons, marks] = psql("select min(day) from public.recitations; select count(*) from public.recitations; select count(*) from public.attendance where day >= (select min(day) from public.recitations);").trim().split('\n');
  assert.ok(Number(lessons) > 1000, 'more than the server sends at once');
  const { stdout, stderr, status } = spawnSync(process.execPath, ['--no-warnings', '--experimental-strip-types', join(process.cwd(), 'scripts/records.mjs'), '--from', from], {
    encoding: 'utf8',
    cwd: folder,
    env: { ...process.env, SUPABASE_URL: url, SUPABASE_SECRET_KEY: secretKey },
  });
  assert.equal(status, 0, stderr);
  const file = /Open "(.+?)"/.exec(stdout)[1];
  const page = readFileSync(join(folder, file), 'utf8');
  const days = page.split('<caption>').filter((table) => /^\w+day /.test(table)).join('');
  const results = days.match(/\. (Good|Mistakes|Fail)(?=<)/g);
  assert.equal(results.length, Number(lessons));
  assert.equal(days.match(/<td>(Present|Late|Absent|Excused)/g).length, Number(marks));
  assert.doesNotMatch(page, /\d mistakes?\b/);
  for (const reason of psql('select reason from public.absence_reports').trim().split('\n')) assert.ok(!page.includes(reason), reason);
});

test('closing the app stops everyone at once, the records can still be read, and opening brings all of it back', async () => {
  const { answer } = await signIn('admin@example.com');
  const token = answer.body.access_token;
  const students = () => ask('/rest/v1/students?select=id', undefined, token);
  assert.equal((await students()).status, 200);
  const before = psql("select nspacl from pg_namespace where nspname = 'public'");

  supabase('db', 'query', '--remote=$REF', 'revoke usage on schema public from public, anon, authenticated');
  try {
    assert.equal((await students()).status, 403);
    assert.equal((await ask('/rest/v1/rpc/server_time', {}, token)).status, 403);
    assert.notEqual((await ask('/functions/v1/manage-people', { action: 'remove', person_id: '00000000-0000-4000-8000-000000000101' }, token)).status, 200);
    assert.equal(psql("select count(*) from auth.users where id = '00000000-0000-4000-8000-000000000101'").trim(), '1');
    assert.match(look(), /NO +│ The app is open to the school +│ closed for everyone/);
    const server = await fetch(`${url}/rest/v1/students?select=id`, { headers: { apikey: secretKey } });
    assert.equal(server.status, 200);
  } finally {
    supabase('db', 'query', '--remote=$REF', 'grant usage on schema public to public, anon, authenticated');
  }
  assert.equal((await students()).status, 200);
  const sorted = (rights) => rights.trim().replace(/[{}]/g, '').split(',').sort();
  assert.deepEqual(sorted(psql("select nspacl from pg_namespace where nspname = 'public'")), sorted(before));
});

// As in "Shut out one person, or a lost phone". The app sends these same requests.
for (const [who, email, table, off, on] of [
  ['a teacher', 'maryam@example.com', 'staff', () => ['PATCH', { is_active: false }], () => ['PATCH', { is_active: true }]],
  ['a parent', 'parent11@example.com', 'guardians', () => ['DELETE'], (links) => ['POST', links]],
]) {
  test(`the lost phone of ${who} who is shut out and let in again stays out, and the new phone is in`, async () => {
    const admin = (await signIn('admin@example.com')).answer.body.access_token;
    const lost = (await signIn(email)).answer.body;
    const students = (token) => ask('/rest/v1/students?select=id&order=id', undefined, token);
    const before = (await students(lost.access_token)).body;
    assert.ok(before.length > 0);
    const records = () => psql('select md5(string_agg(r::text, $$ $$ order by id)) from public.recitations r') + psql('select * from public.staff order by profile_id') + psql('select * from public.guardians order by profile_id, student_id');
    const saved = records();

    const rows = `/rest/v1/${table}?profile_id=eq.${lost.user.id}`;
    const { body: links } = await ask(rows, undefined, admin);
    const isOut = async (phone = lost) => {
      assert.equal((await students(phone.access_token)).status, 401);
      assert.equal((await ask('/auth/v1/token?grant_type=refresh_token', { refresh_token: phone.refresh_token })).status, 400);
    };
    const change = async ([method, body]) => assert.ok((await ask(method === 'POST' ? `/rest/v1/${table}` : rows, body, admin, method)).status < 300);
    await change(off());
    await isOut();
    // The codes still come to the lost phone, until the email is safe.
    const meanwhile = (await signIn(email)).answer.body;
    assert.deepEqual((await students(meanwhile.access_token)).body, []);
    await change(on(links));
    await isOut();
    await isOut(meanwhile);
    const { answer } = await signIn(email);
    assert.deepEqual((await students(answer.body.access_token)).body, before);
    await isOut();
    assert.equal(records(), saved);
  });
}

test('the words that parents sign go in as they are on the paper, and texting goes on and off', async () => {
  // The line that makes the file, as the guide has it, up to where it opens TextEdit.
  const [, make] = /^(printf "insert into public\.text_wordings.+) && open -e wording\.sql$/m.exec(guide);
  execFileSync('bash', ['-c', make], { cwd: folder });
  const file = join(folder, 'wording.sql');
  const words = `☐ Yes, text me. I agree to texts about my child's day, for $0 from "the school".\n\nReply STOP; 100% optional.`;
  writeFileSync(file, readFileSync(file, 'utf8').replace('PASTE THE WORDS HERE', () => words));
  const kept = () => psql("select words from public.text_wordings where version = 'January 2027'").trimEnd();
  supabase('db', 'query', '--remote=$REF', '-f', file);
  try {
    assert.equal(kept(), words);
    assert.match(supabase('db', 'query', '--remote=$REF', '--read-only', 'select version, words from public.text_wordings'), /January 2027/);
    // One parent was recorded before. The guide finds them, and their form can be recorded again later.
    const open = () => supabase('db', 'query', '--remote=$REF', '--read-only', 'select p.full_name, a.agreed_on, a.wording from public.text_agreements a join public.profiles p on p.id = a.profile_id where a.ended_at is null order by p.full_name');
    const admin = (await signIn('admin@example.com')).answer.body.access_token;
    const [id, name, phone] = psql("select id, full_name, phone from public.profiles where email = 'parent11@example.com'").trim().split('|');
    const record = (agreement) => ask('/rest/v1/rpc/record_text_agreement', { p_id: agreement, p_profile_id: id, p_phone: phone, p_agreed_on: '2026-12-01', p_how: 'later_form', p_wording: 'January 2027' }, admin);
    const agreement = randomUUID();
    assert.ok(!open().includes(name));
    assert.deepEqual(await record(agreement), { status: 204, body: null });
    assert.ok(open().includes(name));
    assert.equal((await ask('/rest/v1/rpc/end_text_agreement', { p_id: agreement }, admin)).status, 204);
    assert.ok(!open().includes(name));
    assert.equal((await record(randomUUID())).status, 204);
    psql(`delete from public.text_agreements where profile_id = '${id}'`);

    supabase('db', 'query', '--remote=$REF', "update private.texting set is_on = true, contact = 'office@school.example'");
    assert.match(look(), /Texts to parents +│ on/);
  } finally {
    supabase('db', 'query', '--remote=$REF', 'update private.texting set is_on = false');
    psql("delete from public.text_agreements where wording = 'January 2027'");
    supabase('db', 'query', '--remote=$REF', "delete from public.text_wordings where version = 'January 2027'");
  }
  assert.match(look(), /Texts to parents +│ off/);
  assert.equal(kept(), '');
});

test('a backup that is put back has everything, and people can sign in', async () => {
  const before = everything();
  const backup = join(folder, 'backup.sql');
  supabase('db', 'dump', '--remote=$REF', '--data-only', '--schema', 'public,auth', '-f', backup);
  supabase('db', 'reset', '--no-seed');
  assert.notEqual(everything(), before);
  psql(readFileSync(backup, 'utf8'));
  assert.equal(everything(), before);
  // The first request can still go to the server as it was before the restart.
  const { answer } = await signIn('parent01@example.com').catch(() => signIn('parent01@example.com'));
  assert.equal(answer.status, 200);
});
