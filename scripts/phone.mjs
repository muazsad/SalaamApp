// Starts the local database and the app, so that a phone on the same Wi-Fi can use both.
// Run it with `npm run phone`. Stop the app with Ctrl+C, and the database with `npx supabase stop`.
import { spawn, spawnSync } from 'node:child_process';
import { networkInterfaces } from 'node:os';

import { FAKE_PUSH_PORT } from './fake-push.mjs';
import { reloadEmailTemplate } from './reload-email-template.mjs';

// Parts of Supabase that the app does not use yet. Without them it starts faster.
const NOT_NEEDED = 'studio,postgres-meta,logflare,vector,imgproxy,storage-api,realtime';
// An empty database, or the made-up school as it was before its students had lessons.
const NEEDS_SCHOOL = `select not exists (select from auth.users)
  or (exists (select from auth.users where email = 'kareem@example.com') and not exists (select from public.recitations))`;

// Lets the schedule in the database start the sender, which then sends to the stand-in below.
const startSchedule = (key) => `delete from vault.secrets where name in ('project_url', 'cron_key');
  select vault.create_secret('http://kong:8000', 'project_url'), vault.create_secret('${key}', 'cron_key')`;

function run(command, args, options = {}) {
  const { status, stdout } = spawnSync(command, args, { encoding: 'utf8', ...options });
  return { ok: status === 0, text: stdout?.trim() ?? '' };
}

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function supabase(...args) {
  if (!run('npx', ['supabase', ...args], { stdio: ['ignore', 'ignore', 'inherit'] }).ok) {
    stop(`"npx supabase ${args.join(' ')}" did not work. What it said is above.`);
  }
}

/** This computer's address on the Wi-Fi. A Mac calls its Wi-Fi en0. */
function wifiAddress() {
  const all = Object.entries(networkInterfaces())
    .filter(([name]) => !/^(docker|br-|veth|bridge|utun|vmnet)/.test(name))
    .flatMap(([name, addresses]) => addresses.map((address) => ({ name, ...address })))
    .filter(({ family, internal, address }) => family === 'IPv4' && !internal && !address.startsWith('169.254.'));
  return (all.find(({ name }) => name === 'en0') ?? all[0])?.address;
}

if (!run('docker', ['info']).ok) stop('Docker is not running. Open Docker Desktop, wait until it says it is running, then try again.');
const address = wifiAddress();
if (!address) stop('This computer is not on a network. Join the same Wi-Fi as the phone, then try again.');

console.log('Starting the local database. The first time, it downloads for a few minutes.');
supabase('stop'); // keeps the data. A database that is already running would miss new settings.
supabase('start', '--exclude', NOT_NEEDED);
supabase('migration', 'up');
const sql = (command) => run('docker', ['exec', 'supabase_db_controlpad', 'psql', '-U', 'postgres', '-Atc', command]);
if (sql(NEEDS_SCHOOL).text === 't') supabase('db', 'reset'); // loads the made-up school

const status = run('npx', ['supabase', 'status', '--output', 'json']);
const { PUBLISHABLE_KEY: key, SECRET_KEY: secretKey } = status.ok ? JSON.parse(status.text) : {};
if (!key) stop('The local database did not start. Run "npx supabase start" to see why.');
const api = 'http://127.0.0.1:54321';
await reloadEmailTemplate(api);

// The first call to a function downloads the packages it needs, so make it now and not on the phone.
// Without a login it answers 401, which means that it runs.
const functions = await Promise.all(
  ['manage-people', 'delete-my-account', 'send-messages'].map((name) =>
    fetch(`${api}/functions/v1/${name}`, { method: 'POST', headers: { apikey: key } }).then(({ status }) => status === 401, () => false),
  ),
);
if (functions.includes(false)) {
  console.error('\nThe server functions did not start, so adding people, deleting an account and sending messages will not work. To see why:\n  docker logs supabase_edge_runtime_controlpad\n');
}

// Takes the messages that would have gone to phones, and shows them on a page.
const messages = spawn(process.execPath, ['scripts/fake-push.mjs'], { stdio: 'ignore' });
if (!sql(startSchedule(secretKey)).ok) console.error('\nThe schedule did not start, so no messages will arrive on the test page.\n');

console.log(`
The database is ready. Sign in on the phone with one of these made-up emails:
  maryam@example.com    a teacher
  parent01@example.com  a parent of two children with lessons
  kareem@example.com    a teacher who is also a parent
  admin@example.com     an admin
The code arrives in the test inbox: http://127.0.0.1:54324 on this computer, or http://${address}:54324 on the phone.
Messages to phones arrive on a test page: http://localhost:${FAKE_PUSH_PORT} on this computer, or http://${address}:${FAKE_PUSH_PORT} on the phone.
For a second person at the same time, open http://localhost:8081 in this computer's browser.
`);

const app = spawnSync('npx', ['expo', 'start', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: {
    ...process.env,
    EXPO_PUBLIC_SUPABASE_URL: `http://${address}:54321`,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  },
});
messages.kill();
process.exitCode = app.status ?? 1;
