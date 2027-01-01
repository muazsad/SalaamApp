// Builds the web version of the app for the test site, into dist/. Vercel runs it for the branch `next`
// (vercel.json). With --local it uses the local database instead, to try the test site on this computer.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** Both values are public: they are in the page that every visitor loads. */
function database() {
  if (process.argv.includes('--local')) {
    const { API_URL, PUBLISHABLE_KEY } = JSON.parse(execFileSync('npx', ['supabase', 'status', '--output', 'json'], { encoding: 'utf8' }));
    return { url: API_URL, publishable_key: PUBLISHABLE_KEY };
  }
  return JSON.parse(readFileSync('supabase/test-site/project.json', 'utf8'));
}

const { url, publishable_key } = database();
if (!url || !publishable_key) {
  console.error('supabase/test-site/project.json does not say where the test database is.');
  process.exit(1);
}

// --clear: Metro would otherwise reuse files in which another database was written.
const { status } = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--clear'], {
  stdio: 'inherit',
  env: { ...process.env, TEST_SITE: 'on', EXPO_PUBLIC_SUPABASE_URL: url, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishable_key },
});
process.exit(status ?? 1);
