// Runs the whole-app flows in .maestro with Maestro: `npm run app:test`. They press through the web version of
// the app in Chrome, against the local database, which starts again from the made-up school each time.
// Section 10 of docs/SPEC.md says what they check, and README.md how to install Maestro.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

import { addDays, dayText, schoolClock, schoolToday } from '../supabase/functions/_shared/dates.ts';

const PORT = 8090; // also in the flows
const SCREEN = '500x1700'; // the narrowest Chrome can be, and tall, because Maestro cannot scroll a list on a web page
const SETTINGS = "insert into public.school_settings (school_name, time_zone) values ('Made-up Quran School', 'America/New_York');";
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.wasm': 'application/wasm' };

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

/**
 * The made-up school, in which every day is a school day that began at midnight, for every student. So the flows
 * find the same on a Friday, on a holiday and at night, and there is always a lesson from the day before.
 */
function resetSchool(timeZone) {
  const seed = readFileSync('supabase/seed.sql', 'utf8');
  if (!seed.includes(SETTINGS)) stop('The school settings in supabase/seed.sql have changed. Change SETTINGS in scripts/app-test.mjs as well.');
  const everyDay = `insert into public.school_settings (school_name, time_zone, school_days, starts_at)
    values ('Made-up Quran School', '${timeZone}', '{1,2,3,4,5,6,7}', '00:00');`;
  execFileSync('npx', ['supabase', 'db', 'reset', '--no-seed'], { stdio: ['ignore', 'ignore', 'inherit'] });
  execFileSync('docker', ['exec', '-i', 'supabase_db_controlpad', 'psql', '-U', 'postgres', '-q', '-1', '-v', 'ON_ERROR_STOP=1'], {
    input: `${seed.replace(SETTINGS, () => everyDay)}\nupdate public.students set schedule_id = null;`,
    stdio: ['pipe', 'ignore', 'inherit'],
  });
}

/** Builds the app as a browser gets it, for the local database. It is not the test site: everyone signs in. */
function build(folder, { API_URL, PUBLISHABLE_KEY }) {
  // --clear: Metro would otherwise reuse files in which another database was written.
  const { status } = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--clear', '--output-dir', folder], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, TEST_SITE: '', CI: '1', EXPO_PUBLIC_SUPABASE_URL: API_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY },
  });
  if (status !== 0) stop('The web version of the app could not be built. Why is above.');
}

/** Every address that is not a file is a screen of the app. */
function serve(folder) {
  const server = createServer((request, response) => {
    const path = join(folder, normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname)));
    const file = existsSync(path) && statSync(path).isFile() ? path : join(folder, 'index.html');
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(file).pipe(response);
  });
  return new Promise((resolve, reject) => server.once('error', reject).listen(PORT, 'localhost', () => resolve(server)));
}

const quietly = { ...process.env, MAESTRO_CLI_NO_ANALYTICS: 'true', MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true', MAESTRO_DISABLE_UPDATE_CHECK: 'true' };
if (spawnSync('maestro', ['--version'], { stdio: 'ignore', env: quietly }).status !== 0) stop('Maestro is not installed. README.md says how, under "Test the whole app".');
const stack = spawnSync('npx', ['supabase', 'status', '--output', 'json'], { encoding: 'utf8' });
if (stack.status !== 0) stop('The local database is not running. Start it with: npx supabase start');

// Said before anything is built, while there is still time to stop it.
console.log('This empties the local database, and starts it again from the made-up school. Everything you tried out there will be gone. To keep it, press Ctrl+C now.');

const folder = mkdtempSync(join(tmpdir(), 'controlpad-web-'));
let server;
try {
  console.log('Building the web version of the app.');
  build(folder, JSON.parse(stack.stdout));
  server = await serve(folder);

  // The flows take a few minutes, and must not see a new day begin.
  const timeZone = ['America/New_York', 'Asia/Tokyo'].find((zone) => schoolClock(zone) < '23:00');
  console.log('Starting again from the made-up school.');
  resetSchool(timeZone);
  const today = schoolToday(timeZone);
  const [thisDay, dayBefore] = [today, addDays(today, -1)].map((day) => dayText(day) + (day.slice(0, 4) === today.slice(0, 4) ? '' : ` ${day.slice(0, 4)}`));

  // Anything after the command goes to Maestro, such as --format junit.
  const maestro = spawn(
    'maestro',
    ['test', '--headless', '--screen-size', SCREEN, '-e', `TODAY=${thisDay}`, '-e', `YESTERDAY=${dayBefore}`, ...process.argv.slice(2), '.maestro'],
    { stdio: 'inherit', env: quietly },
  );
  process.exitCode = await new Promise((resolve) => maestro.once('close', (code) => resolve(code ?? 1)));
} finally {
  server?.close();
  rmSync(folder, { recursive: true, force: true });
}
