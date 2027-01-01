// Proves that nobody can get "Try as teacher" and the others in a real app. It makes the same bundles
// that go to the app stores and looks inside them. The phone builds are made with TEST_SITE on, which is
// the worst that could go wrong. Run it with `npm run real-build:test`. It needs no database.
// It also proves that the drafts of the web pages (section 22 of docs/SPEC.md) are in none of these builds, and that
// the test site has nothing at their addresses. The drafts are made first, so that they are there to be found.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { promisify } from 'node:util';

import { LOGINS, PASSWORD } from '../src/features/test-site/logins.ts';
import { makePages, OUT as PAGES_FOLDER } from './paperwork-pages.mjs';

const run = promisify(execFile);
const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const LOCAL = 'http://127.0.0.1:54321';
const folder = mkdtempSync(path.join(tmpdir(), 'real-build-'));
after(() => rmSync(folder, { recursive: true, force: true }));

const WORDS = [PASSWORD, ...LOGINS.flatMap(({ label, email }) => [label, email]), 'Test site: made-up data'];
const FILES = ['src/features/test-site/on.tsx', 'src/features/test-site/logins.ts'];

makePages();
const PAGES = readdirSync(PAGES_FOLDER).filter((file) => file.endsWith('.html'));
/** Every piece of text on the pages that is long enough to be theirs alone. */
const SENTENCES = PAGES.flatMap((page) =>
  readFileSync(path.join(PAGES_FOLDER, page), 'utf8')
    .split(/<[^>]+>/)
    .map((text) => text.trim().replaceAll('&quot;', '"'))
    .filter((text) => text.length >= 40),
);
const PAGE_FILES = ['docs/paperwork/', 'scripts/paperwork'];

/** The source map of a web build is a list of smaller ones. */
const sourcesIn = (map) => (map.sections ? map.sections.flatMap((section) => sourcesIn(section.map)) : map.sources);

const outputOf = (platform, env) => path.join(folder, `${platform}-${env.TEST_SITE ?? 'plain'}`);

/** Which of our words and files are in a build. The source map names every file that went into it. */
async function build(platform, env) {
  const out = outputOf(platform, env);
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
    ...[...WORDS, ...SENTENCES].filter((word) => code.some((bytes) => bytes.includes(word))),
    ...FILES.filter((file) => sources.some((source) => source.endsWith(file))),
    ...PAGE_FILES.filter((file) => sources.some((source) => source.includes(file))),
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
    const env = { TEST_SITE: 'on', EXPO_PUBLIC_SUPABASE_URL: LOCAL };
    assert.deepEqual(await build('web', env), [...WORDS, ...FILES]);
    nothingAtTheAddressesOfThePages(outputOf('web', env));
  });
});

/** Vercel gives the file with that name when there is one, and otherwise what the rewrite in vercel.json says. */
function nothingAtTheAddressesOfThePages(out) {
  const [{ source, destination }] = vercel.rewrites;
  const names = PAGES.map((page) => path.basename(page, '.html'));
  const folders = ['', 'controlpad/', 'pages/', 'docs/paperwork/', 'docs/paperwork/pages/'];
  const addresses = [
    ...folders.flatMap((at) => names.flatMap((name) => ['', '/', '.html', '.md'].map((end) => `/${at}${name}${end}`))),
    '/controlpad/privacy', // the suggested one
    '/docs/paperwork/pages/pages.css',
  ];
  for (const address of addresses) {
    assert.ok(!existsSync(path.join(out, address)), `${address} is a file`);
    assert.match(address, new RegExp(`^${source}$`), `${address} is not sent on to the app`);
  }
  assert.equal(destination, '/index.html');
  // The one page there is. What is in it was looked through with everything else.
  assert.deepEqual(readdirSync(out, { recursive: true }).filter((file) => /\.(html?|md)$/.test(file)), ['index.html']);
}

// Otherwise the tests above might look for the wrong things here as well.
test('the pages are made, and every one is a draft', () => {
  assert.deepEqual(PAGES, ['delete-account.html', 'privacy-policy.html', 'texting-terms.html']);
  assert.ok(SENTENCES.length > 100, `${SENTENCES.length} sentences`);
  for (const page of PAGES) {
    const html = readFileSync(path.join(PAGES_FOLDER, page), 'utf8');
    assert.match(html, /<p class="draft"><strong>Draft, not published\.<\/strong>/);
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  }
});

test('it cannot be built for any other database', async () => {
  const load = (url) => run(process.execPath, ['-e', "require('./metro.config.js')"], { env: { ...process.env, TEST_SITE: 'on', EXPO_PUBLIC_SUPABASE_URL: url } });
  await load(LOCAL);
  for (const url of ['https://school.example.com', '', `${LOCAL}.example.com`]) await assert.rejects(load(url), /can only be built for the test database/);
});
