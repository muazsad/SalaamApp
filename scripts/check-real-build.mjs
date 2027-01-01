// Proves that nobody can get "Try as teacher" and the others in a real app. It makes the same bundles
// that go to the app stores and looks inside them. The phone builds are made with TEST_SITE on, which is
// the worst that could go wrong. Run it with `npm run real-build:test`. It needs no database.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { promisify } from 'node:util';

import { LOGINS, PASSWORD } from '../src/features/test-site/logins.ts';

const run = promisify(execFile);
const LOCAL = 'http://127.0.0.1:54321';
const folder = mkdtempSync(path.join(tmpdir(), 'real-build-'));
after(() => rmSync(folder, { recursive: true, force: true }));

const WORDS = [PASSWORD, ...LOGINS.flatMap(({ label, email }) => [label, email]), 'Test site: made-up data'];
const FILES = ['src/features/test-site/on.tsx', 'src/features/test-site/logins.ts'];

/** The source map of a web build is a list of smaller ones. */
const sourcesIn = (map) => (map.sections ? map.sections.flatMap((section) => sourcesIn(section.map)) : map.sources);

/** Which of our words and files are in a build. The source map names every file that went into it. */
async function build(platform, env) {
  const out = path.join(folder, `${platform}-${env.TEST_SITE ?? 'plain'}`);
  await run('npx', ['expo', 'export', '--platform', platform, '--source-maps', '--output-dir', out], {
    env: { ...process.env, TEST_SITE: undefined, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'any', ...env },
    maxBuffer: 1e8,
  });
  const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((file) => file.isFile());
  const maps = files.filter(({ name }) => name.endsWith('.map'));
  const sources = maps.flatMap((file) => sourcesIn(JSON.parse(readFileSync(path.join(file.parentPath, file.name), 'utf8'))));
  // The whole app is there, or finding nothing would prove nothing.
  assert.ok(sources.some((source) => source.endsWith('src/features/auth/components/AppStack.tsx')), 'the app is in the build');
  const code = files.filter((file) => !maps.includes(file)).map((file) => readFileSync(path.join(file.parentPath, file.name)));
  return [
    ...WORDS.filter((word) => code.some((bytes) => bytes.includes(word))),
    ...FILES.filter((file) => sources.some((source) => source.endsWith(file))),
  ];
}

describe('the test site', { concurrency: 4 }, () => {
  test('is not in the iPhone app, even when it is asked for', async () => {
    assert.deepEqual(await build('ios', { TEST_SITE: 'on', EXPO_PUBLIC_SUPABASE_URL: LOCAL }), []);
  });
  test('is not in the Android app, even when it is asked for', async () => {
    assert.deepEqual(await build('android', { TEST_SITE: 'on', EXPO_PUBLIC_SUPABASE_URL: LOCAL }), []);
  });
  test('is not in an ordinary web version', async () => {
    assert.deepEqual(await build('web', { EXPO_PUBLIC_SUPABASE_URL: 'https://school.example.com' }), []);
  });
  // Otherwise the tests above might look for the wrong things.
  test('is in the web version of the test site', async () => {
    assert.deepEqual(await build('web', { TEST_SITE: 'on', EXPO_PUBLIC_SUPABASE_URL: LOCAL }), [...WORDS, ...FILES]);
  });
});

test('it cannot be built for any other database', async () => {
  const load = (url) => run(process.execPath, ['-e', "require('./metro.config.js')"], { env: { ...process.env, TEST_SITE: 'on', EXPO_PUBLIC_SUPABASE_URL: url } });
  await load(LOCAL);
  for (const url of ['https://school.example.com', '', `${LOCAL}.example.com`]) await assert.rejects(load(url), /can only be built for the test database/);
});
