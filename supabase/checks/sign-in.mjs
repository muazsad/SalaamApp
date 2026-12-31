// Checks the sign-in settings in supabase/config.jsonc on the running local stack, with the made-up
// school: `npm run auth:test`.
//
// One thing cannot be closed here. To a stranger who calls the server directly, Supabase answers
// "Signups not allowed for otp" for an email it does not know. The app never shows that (see
// sendCodeProblem in src/features/auth/rules.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ask, signIn } from './local.mjs';

const KNOWN = 'parent10@example.com';
const UNKNOWN = 'nobody@example.com';

test('a code comes by email, without a link, and signs the person in once', async () => {
  const { message, code, answer } = await signIn(KNOWN);
  assert.equal(message.Subject, 'Your ControlPad code');
  assert.match(code, /^\d{6}$/);
  assert.doesNotMatch(message.HTML, /<a\b|https?:/);
  assert.equal(answer.status, 200);

  const me = await ask('/rest/v1/profiles?select=email', undefined, answer.body.access_token);
  assert.deepEqual(me.body, [{ email: KNOWN }]);

  const again = await ask('/auth/v1/verify', { email: KNOWN, token: code, type: 'email' });
  assert.equal(again.status, 403);
});

test('nobody can make their own account', async () => {
  const ways = [
    ['/auth/v1/signup', { email: UNKNOWN, password: 'made-up password' }],
    ['/auth/v1/signup', {}], // without an email or a password
    ['/auth/v1/otp', { email: UNKNOWN, create_user: true }],
    ['/auth/v1/otp', { phone: '+14135550199', create_user: true }],
  ];
  for (const [path, body] of ways) {
    const { status } = await ask(path, body);
    assert.ok(status >= 400 && status < 500, `${path} ${JSON.stringify(body)} answered ${status}`);
  }
});

test('a wrong code or password gets the same answer for a known and an unknown email', async () => {
  for (const [path, secret] of [
    ['/auth/v1/verify', { token: '000000', type: 'email' }],
    ['/auth/v1/token?grant_type=password', { password: 'made-up password' }],
  ]) {
    const known = await ask(path, { email: KNOWN, ...secret });
    const unknown = await ask(path, { email: UNKNOWN, ...secret });
    assert.ok(known.status >= 400);
    assert.deepEqual(unknown, known);
  }
});
