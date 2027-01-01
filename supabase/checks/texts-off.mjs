// Who may start send-texts, and that it cannot start where it should not: on a hosted project without its settings, with
// those of another project, or on a copy of the database on somebody's computer. It runs the functions themselves and
// needs no server: nothing may be read or sent at all, so any request fails the test. See also sender-key.mjs.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

const KEYS = { default: 'sb_secret_made-up-default', cron: 'sb_secret_made-up-cron' };
const HOSTED = 'https://made-up.example.com';
const LOCAL = 'http://kong:8000';
const KEYS_OF_THE_PROJECT = { SUPABASE_SECRET_KEYS: JSON.stringify(KEYS), SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_made-up"}' };
const SETTINGS = {
  TEXT_SERVICE_URL: 'https://api.twilio.com',
  TEXTING_FOR: HOSTED,
  TWILIO_ACCOUNT_SID: 'made-up-account',
  TWILIO_API_KEY: 'made-up-key',
  TWILIO_API_SECRET: 'made-up-secret',
  TWILIO_MESSAGING_SERVICE_SID: 'made-up-service',
  TEXT_REPLIES_URL: `${HOSTED}/functions/v1/text-replies`,
};
const STAND_IN = { ...SETTINGS, TEXT_SERVICE_URL: 'http://host.docker.internal:18331', TEXTING_FOR: LOCAL };

let env = {};
globalThis.Deno = { env: { get: (name) => env[name] } };
const errors = mock.method(console, 'error', () => {});
const requests = [];
mock.method(globalThis, 'fetch', async (address) => {
  requests.push(String(address));
  return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
});

let copies = 0;
/** The function as it starts on a project with these settings. */
async function start(name, url, settings) {
  env = { SUPABASE_URL: url, ...KEYS_OF_THE_PROJECT, ...settings };
  for (const key of Object.keys(SETTINGS)) delete process.env[key];
  Object.assign(process.env, env);
  const { default: made } = await import(`../functions/${name}/index.ts?${(copies += 1)}`);
  return async (headers = {}, body = undefined) => {
    requests.length = 0;
    const response = await made.fetch(new Request(`${url}/functions/v1/${name}`, { method: 'POST', headers, body }));
    return { status: response.status, body: await response.text(), requests: [...requests] };
  };
}
const withKey = { apikey: KEYS.cron };

test('only the key named "cron" starts the sender', async () => {
  const call = await start('send-texts', HOSTED, SETTINGS);
  for (const apikey of [undefined, 'sb_publishable_made-up', KEYS.default, `${KEYS.cron}x`]) {
    const { status, requests } = await call(apikey ? { apikey } : {});
    assert.deepEqual([status, requests], [401, []]);
  }
});

test('with its settings it starts, and asks the database first', async () => {
  const call = await start('send-texts', HOSTED, SETTINGS);
  const { status, requests } = await call(withKey);
  assert.deepEqual([status, requests], [200, [`${HOSTED}/rest/v1/rpc/claim_due_texts`]]); // which says that nothing may go
});

const STOPPED = [
  ['without any setting, as it is now', HOSTED, {}, Object.keys(SETTINGS)],
  ...Object.keys(SETTINGS).map((name) => [`without ${name}`, HOSTED, { ...SETTINGS, [name]: '' }, [name]]),
  ['with the settings of another project, such as a test copy', 'https://another.example.com', SETTINGS, ['TEXTING_FOR']],
  ['with an address that is not Twilio’s', HOSTED, { ...SETTINGS, TEXT_SERVICE_URL: 'https://api.twilio.com.example.com' }, ['TEXT_SERVICE_URL']],
  ['with the stand-in on a hosted project', HOSTED, { ...STAND_IN, TEXTING_FOR: HOSTED }, ['TEXT_SERVICE_URL']],
  ['with all the real settings on a local database', LOCAL, SETTINGS, ['TEXT_SERVICE_URL', 'TEXTING_FOR']],
  ['with the real address on a local database', LOCAL, { ...STAND_IN, TEXT_SERVICE_URL: SETTINGS.TEXT_SERVICE_URL }, ['TEXT_SERVICE_URL']],
];
for (const [name, url, settings, missing] of STOPPED) {
  test(`${name} it does not start, and says why without saying any value`, async () => {
    errors.mock.resetCalls();
    const call = await start('send-texts', url, settings);
    const { status, body, requests } = await call(url === LOCAL ? { apikey: KEYS.default } : withKey);
    assert.deepEqual([status, JSON.parse(body).failed.sort(), requests], [500, [...missing].sort(), []]);
    const log = JSON.stringify(errors.mock.calls.map((one) => one.arguments));
    for (const value of Object.values(SETTINGS)) assert.ok(!log.includes(value));
  });
}

test('without its settings, text-replies lets nobody in', async () => {
  for (const settings of [{}, { TEXT_REPLIES_URL: SETTINGS.TEXT_REPLIES_URL }, { TWILIO_AUTH_TOKEN: 'made-up-token' }]) {
    const call = await start('text-replies', HOSTED, settings);
    const { status, requests } = await call({ 'content-type': 'application/x-www-form-urlencoded', 'x-twilio-signature': 'AAAA' }, 'From=%2B14135550101&Body=START');
    assert.deepEqual([status, requests], [403, []]);
  }
});
