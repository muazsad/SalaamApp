// Checks scripts/create-first-admin.mjs. It needs an empty local database:
// `npx supabase db reset --no-seed`, then `node --test supabase/checks/first-admin.mjs`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

import { ask, secretKey, signIn, url } from './local.mjs';

const createAdmin = (email) =>
  spawnSync(
    process.execPath,
    ['scripts/create-first-admin.mjs', '--email', email, '--name', 'Salma Example', '--display-name', 'Ustadha Salma', '--school', 'Made-up Quran School'],
    { encoding: 'utf8', env: { ...process.env, SUPABASE_URL: url, SUPABASE_SECRET_KEY: secretKey } },
  );

test('the first admin can sign in, and there is only one first admin', async () => {
  const first = createAdmin('admin@example.com');
  assert.equal(first.status, 0, first.stderr);

  const { answer } = await signIn('admin@example.com');
  const token = answer.body.access_token;
  const staff = await ask('/rest/v1/staff?select=display_name,is_admin,is_active', undefined, token);
  assert.deepEqual(staff.body, [{ display_name: 'Ustadha Salma', is_admin: true, is_active: true }]);
  const settings = await ask('/rest/v1/school_settings?select=school_name,time_zone', undefined, token);
  assert.deepEqual(settings.body, [{ school_name: 'Made-up Quran School', time_zone: 'America/New_York' }]);

  // The look of docs/pilot/setup.md. The email is a made-up one, and that is all it may find.
  const look = spawnSync('npx', ['supabase', 'db', 'query', '--read-only', '-f', 'supabase/real/check.sql', '--agent', 'no'], { encoding: 'utf8' }).stdout;
  assert.deepEqual(look.split('\n').filter((line) => line.includes('│ NO ')).map((line) => line.split('│')[2].trim()), ['There is no made-up data'], look);
  assert.equal(look.match(/│ yes /g)?.length, 5, look);

  const second = createAdmin('second@example.com');
  assert.equal(second.status, 1);
  assert.match(second.stderr, /already has an admin/);
});

// docs/pilot/setup.md, for a wrong email in step 6.
const takeAway = () => spawnSync('npx', ['supabase', 'db', 'query', '-f', 'supabase/real/remove-first-admin.sql'], { encoding: 'utf8' });

test('the first admin can be taken away and made again, until someone else is there', async () => {
  const removed = takeAway();
  assert.equal(removed.status, 0, removed.stderr);
  assert.equal((await ask('/auth/v1/otp', { email: 'admin@example.com', create_user: false })).status, 422); // there is no such login
  const again = createAdmin('right@example.com');
  assert.equal(again.status, 0, again.stderr);
  const { answer } = await signIn('right@example.com');

  // Anything that an admin can add first.
  for (const [table, row] of Object.entries({
    classes: { name: 'Class 1' },
    courses: { name: 'Math' },
    schedules: { name: 'Weekend', days: [6, 7], starts_at: '09:00' },
    school_breaks: { name: 'Spring', starts_on: '2027-04-01', ends_on: '2027-04-02' },
    announcements: { id: '00000000-0000-4000-8000-000000000901', text: 'Made-up words' },
  })) {
    const send = (method, path, body) => fetch(`${url}/rest/v1/${path}`, { method, headers: { apikey: secretKey, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    assert.equal((await send('POST', table, row)).status, 201, table);
    const refused = takeAway();
    assert.notEqual(refused.status, 0, table);
    assert.match(refused.stderr + refused.stdout, new RegExp(`there is something in ${table}`));
    const staff = await ask('/rest/v1/staff?select=is_admin', undefined, answer.body.access_token);
    assert.deepEqual(staff.body, [{ is_admin: true }], table);
    assert.equal((await send('DELETE', `${table}?id=not.is.null`)).status, 204, table);
  }
  assert.equal(takeAway().status, 0);
});
