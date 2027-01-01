// Makes the web version of the app for the school's own database, into dist-real/, which git ignores. It publishes
// nothing. docs/pilot/setup.md says how to run it, and what to do with the folder.
//   npm run real-site:build -- --url https://….supabase.co --key sb_publishable_… --site https://….vercel.app
// With --local it uses the local database instead, to try it on this computer.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { problemWith, signUpsAreClosed, siteSettings } from './pilot/real-site.ts';

const OUT = 'dist-real';
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

const text = { type: 'string' };
const { values } = parseArgs({ options: { url: text, key: text, site: text, local: { type: 'boolean' } } });
if (values.local) {
  const { API_URL, PUBLISHABLE_KEY } = JSON.parse(execFileSync('npx', ['supabase', 'status', '--output', 'json'], { encoding: 'utf8' }));
  Object.assign(values, { url: API_URL, key: PUBLISHABLE_KEY, site: 'http://localhost:8091' });
} else {
  const problem = problemWith(values, json('supabase/test-site/project.json').url);
  if (problem) stop(problem);
}
const { url, key, site } = values;

// Answers only when the address and the key belong together.
const answer = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } }).catch(() => null);
if (!answer?.ok) stop('The database did not answer. Check --url and --key, and that the project is not paused.');
if (!signUpsAreClosed(await answer.json())) stop('Strangers can still make an account there. Send the sign-in settings first: step 4 of docs/pilot/setup.md.');

// --clear: Metro would otherwise reuse files in which another database was written.
const { status } = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--clear', '--output-dir', OUT], {
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, TEST_SITE: '', EXPO_PUBLIC_SUPABASE_URL: url, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, EXPO_PUBLIC_APP_LINK: site },
});
if (status !== 0) stop('The website could not be built. Why is above.');
writeFileSync(`${OUT}/vercel.json`, `${JSON.stringify(siteSettings(json('vercel.json')), null, 2)}\n`);
console.log(`Done. The website for ${url} is in ${OUT}/. It is not published yet.`);
