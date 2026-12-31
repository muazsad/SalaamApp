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

  const second = createAdmin('second@example.com');
  assert.equal(second.status, 1);
  assert.match(second.stderr, /already has an admin/);
});
