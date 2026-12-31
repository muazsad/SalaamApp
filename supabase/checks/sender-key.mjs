// Who may start send-messages on a hosted project, where the secret keys have names. The local stack
// has only one key, so this cannot be seen there. It runs the function itself and needs no server: a
// caller who is let in is stopped by the address of the push service, before anything is read or sent.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

const KEYS = { default: 'sb_secret_made-up-default', cron: 'sb_secret_made-up-cron' };
const env = {
  SUPABASE_URL: 'https://made-up.example.com',
  SUPABASE_SECRET_KEYS: JSON.stringify(KEYS),
  SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_made-up"}',
};
globalThis.Deno = { env: { get: (name) => env[name] } };
Object.assign(process.env, env);
mock.method(console, 'error', () => {});
mock.method(globalThis, 'fetch', () => assert.fail('Nothing may be read or sent.'));
const { default: sender } = await import('../functions/send-messages/index.ts');

const call = async (apikey) => {
  const response = await sender.fetch(new Request(`${env.SUPABASE_URL}/functions/v1/send-messages`, { method: 'POST', headers: apikey ? { apikey } : {} }));
  return { status: response.status, body: await response.text() };
};
const STOPPED = { status: 500, body: '{"failed":["push_service_url"]}' };

test('only the key named "cron" starts the sender', async () => {
  for (const key of [undefined, 'sb_publishable_made-up', KEYS.default, `${KEYS.cron}x`]) assert.equal((await call(key)).status, 401);
  assert.deepEqual(await call(KEYS.cron), STOPPED); // let in, but it has no push service to send to
});

test('a hosted project never sends to a stand-in', async () => {
  env.PUSH_SERVICE_URL = 'http://host.docker.internal:18330';
  assert.deepEqual(await call(KEYS.cron), STOPPED);
});

test('a local database never sends to the real service', async () => {
  env.SUPABASE_URL = process.env.SUPABASE_URL = 'http://kong:8000';
  env.PUSH_SERVICE_URL = 'https://exp.host';
  const { default: local } = await import('../functions/send-messages/index.ts?local');
  const response = await local.fetch(new Request('http://kong:8000/', { method: 'POST', headers: { apikey: KEYS.default } }));
  assert.deepEqual({ status: response.status, body: await response.text() }, STOPPED);
});
