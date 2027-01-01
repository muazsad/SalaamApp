// Scratch only. Opens every screen in every state on an emulator or a simulator, takes pictures and measures.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FLOWS } from './scenes.mjs';
import { startServer } from './server.mjs';

const { PLATFORM = 'android', OUT = 'out', REPLAY, KEEP, ONLY, SHARD } = process.env;
const ANDROID = PLATFORM === 'android';
const APP = 'com.example.controlpad';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...args) => execFileSync('adb', args, { maxBuffer: 1e8, timeout: 30_000 });
const shoot = (file) => ANDROID ? writeFileSync(file, adb('exec-out', 'screencap', '-p')) : execFileSync('xcrun', ['simctl', 'io', 'booted', 'screenshot', '--type=png', file], { stdio: 'ignore', timeout: 30_000 });
const launch = () => {
  if (ANDROID) { try { adb('shell', 'am', 'force-stop', APP); } catch {} adb('shell', 'monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1'); }
  else { try { execFileSync('xcrun', ['simctl', 'terminate', 'booted', APP], { stdio: 'ignore' }); } catch {} execFileSync('xcrun', ['simctl', 'launch', 'booted', APP], { stdio: 'inherit' }); }
};

const server = startServer({ replay: REPLAY });
const results = [];
let signedInAs;

async function fresh() {
  const before = server.started();
  try { await server.ask('reload', {}, 4000); } catch { launch(); }
  const until = Date.now() + 15_000;
  while (server.started() === before) {
    if (Date.now() > until) { launch(); await sleep(6000); }
    if (Date.now() > until + 40_000) throw new Error('The app did not start.');
    await sleep(50);
  }
}

async function shot(name, { max = 9, keyboard = false } = {}) {
  await server.quiet();
  await sleep(ANDROID ? 250 : 650);
  const report = await server.ask('report');
  // The scrolling part of what is on top, and every page of it.
  const main = report.scrolls.filter(({ w }) => w > 200).sort((a, b) => b.h - a.h)[0];
  const pages = main && !keyboard ? Math.min(max, Math.max(1, Math.ceil((main.content - main.h) / (main.h * 0.9) - 0.01) + 1)) : 1;
  const files = [];
  for (let page = 0; page < pages; page += 1) {
    if (page > 0 || (main && !keyboard)) { await server.ask('scroll', { which: main.id, y: page * main.h * 0.9 }); await sleep(ANDROID ? 130 : 220); }
    const file = `${name}.${page + 1}.png`;
    await sleep(2200); // until the scroll bar has gone
    shoot(join(OUT, file));
    files.push(file);
  }
  results.push({ name, files, ...report });
  console.log(`  ${name} (${files.length})`);
}
async function see(text, patience = 15_000) {
  const until = Date.now() + patience;
  for (;;) {
    const all = (await server.ask('texts')).join('\n');
    if (all.includes(text)) return;
    if (Date.now() > until) throw new Error(`Never saw "${text}". There is: ${all.replaceAll('\n', ' | ').slice(0, 600)}`);
    await sleep(120);
  }
}
globalThis.schoolToday = process.env.SCHOOL_TODAY;
const app = {
  ask: server.ask, shot, see, sleep,
  mode: (kind, more = {}) => server.setMode({ kind, ...more }),
  go: async (to) => { await server.ask('go', { to }); await server.quiet(); },
  press: async (label) => { await server.ask('press', { label }); await sleep(120); await server.quiet(150); },
  type: async (label, text) => { await server.ask('type', { label, text }); await sleep(60); },
  fingers: async (text) => { if (ANDROID) { adb('shell', 'input', 'text', text.replaceAll(' ', '%s')); await sleep(2500); } },
  focus: async (label) => { await server.ask('focus', { label }); await sleep(1200); },
  hideKeyboard: async (label) => { await server.ask('blur', { label }); await sleep(600); },
  fresh,
};

launch();
const started = Date.now();
const problems = [];
const [part, parts] = (SHARD ?? '1/1').split('/').map(Number);
const flows = FLOWS.filter(({ name }) => !ONLY || new RegExp(ONLY).test(name)).filter((_, n) => n % parts === part - 1);
for (const { name, as, run, store = {}, before } of flows) {
  if (results.length === 0 && problems.length >= 6) break; // nothing works, so do not go on for an hour
  console.log(`${name} (${Math.round((Date.now() - started) / 1000)} s)`);
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      server.setMode({ kind: 'normal' });
      if (signedInAs !== as) {
        await fresh();
        if (as === null) await server.ask('signOut'); else await server.ask('signIn', { email: as });
        signedInAs = as;
      }
      for (const [key, value] of Object.entries({ 'stand-in-phone': 'ExponentPushToken[stand-in-00000000]', ...store })) await server.ask('store', { key, value });
      before?.(app);
      await fresh();
      await run(app);
      break;
    } catch (error) {
      console.log(`  PROBLEM ${error.message}`);
      problems.push({ name, attempt, error: error.message });
      try { shoot(join(OUT, `PROBLEM-${name}-${attempt}.png`)); } catch {}
      signedInAs = undefined;
      if (/Never saw|No button|No field/.test(error.message)) break;
    }
  }
}
if (KEEP) server.keep(KEEP);
writeFileSync(join(OUT, 'results.json'), JSON.stringify({ results, problems, errors: server.errors, misses: [...server.misses] }));
console.log(JSON.stringify({ shots: results.length, problems, errors: server.errors.slice(0, 10), misses: [...server.misses].slice(0, 20), seconds: Math.round((Date.now() - started) / 1000) }, null, 1));
server.stop();
process.exit(0);
