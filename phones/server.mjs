// Scratch only. Stands between the app and the local database: it can hold, break or empty answers, and
// keeps them, so that an iPhone simulator on a computer without the database gets the same ones.
import { createHash } from 'node:crypto';
import { createServer, request } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';

export const PORT = 54400;
const hash = (text) => createHash('sha1').update(text).digest('hex').slice(0, 12);
const who = (headers) => {
  try { return JSON.parse(Buffer.from((headers.authorization ?? '').split('.')[1], 'base64url')).sub ?? 'anon'; } catch { return 'anon'; }
};

export function startServer({ replay = null }) {
  const kept = replay ? JSON.parse(readFileSync(replay, 'utf8')) : {};
  const misses = new Set();
  let mode = { kind: 'normal' };
  let held = [];
  let inflight = 0;
  let last = Date.now();
  const done = () => { inflight -= 1; last = Date.now(); };

  const waiting = []; // the app, waiting for something to do
  const answers = new Map();
  let appStarted = 0;
  const errors = [];
  let n = 0;

  const applies = (url) => (mode.auth || !/\/auth\/v1\//.test(url)) && !(mode.except ?? /server_time|profiles\?.*id=eq|stand-in/).test(url) && (!mode.only || mode.only.test(url));

  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      if (req.url.startsWith('/__probe/next')) {
        if (req.url.includes('first=1')) { appStarted += 1; waiting.length = 0; }
        waiting.push(res);
        setTimeout(() => { const at = waiting.indexOf(res); if (at >= 0) { waiting.splice(at, 1); res.end('{}'); } }, 20_000);
        return;
      }
      if (req.url === '/__probe/done') {
        const { id, errors: seen, ...answer } = JSON.parse(body);
        errors.push(...(seen ?? []));
        answers.get(id)?.(answer);
        answers.delete(id);
        res.end('{}');
        return;
      }
      void pass(req, res, body);
    });
  });

  async function pass(req, res, body) {
    last = Date.now();
    const touched = applies(req.url);
    if (touched && mode.kind === 'hold') return void held.push(() => void pass(req, res, body));
    if (touched && mode.kind === 'offline') { await new Promise((r) => setTimeout(r, 30)); return void req.socket.destroy(); }
    inflight += 1;
    const sub = who(req.headers);
    const key = `${req.method} ${req.url} ${sub} ${hash(body)}`;
    const loose = `${req.method} ${req.url.split('?')[0]} ${sub}`;
    let answer;
    if (replay) {
      answer = kept[key] ?? kept[loose];
      if (!kept[key]) misses.add(key);
      answer ??= { status: 404, headers: { 'content-type': 'application/json' }, body: Buffer.from('{"message":"not kept"}').toString('base64') };
    } else {
      answer = await new Promise((resolve) => {
        const on = request({ host: '127.0.0.1', port: 54321, method: req.method, path: req.url, headers: { ...req.headers, host: '127.0.0.1:54321', 'accept-encoding': 'identity' } }, (from) => {
          const parts = [];
          from.on('data', (part) => parts.push(part));
          from.on('end', () => {
            const { 'content-type': type, 'content-range': range } = from.headers;
            resolve({ status: from.statusCode, headers: { ...(type && { 'content-type': type }), ...(range && { 'content-range': range }) }, body: Buffer.concat(parts).toString('base64') });
          });
        });
        on.on('error', () => resolve({ status: 502, headers: {}, body: '' }));
        on.end(body);
      });
      kept[key] ??= answer;
      kept[loose] ??= answer;
    }
    let text = Buffer.from(answer.body, 'base64');
    if (touched && mode.kind === 'change') {
      for (const [part, change] of mode.changes) {
        if (!part.test(decodeURIComponent(req.url))) continue;
        text = Buffer.from(JSON.stringify(change(JSON.parse(text.toString() || 'null'))));
      }
    }
    res.writeHead(answer.status, answer.headers);
    res.end(text);
    done();
  }
  server.listen(PORT, '0.0.0.0');
  server.keepAliveTimeout = 60_000;

  const ask = async (op, args = {}, patience = 20_000) => {
    const until = Date.now() + patience;
    while (waiting.length === 0) {
      if (Date.now() > until) throw new Error(`The app does not answer (${op}).`);
      await new Promise((r) => setTimeout(r, 25));
    }
    const id = (n += 1);
    const answered = new Promise((resolve, reject) => {
      answers.set(id, resolve);
      setTimeout(() => reject(new Error(`No answer to ${op}.`)), patience);
    });
    waiting.shift().end(JSON.stringify({ id, op, ...args }));
    const { ok, value, error } = await answered;
    if (!ok) throw new Error(`${op}: ${error}`);
    return value;
  };
  return {
    ask,
    errors,
    misses,
    started: () => appStarted,
    setMode(next) {
      const free = held;
      held = [];
      mode = next;
      free.forEach((go) => go());
    },
    async quiet(ms = 450, patience = 12_000) {
      const until = Date.now() + patience;
      while ((inflight > 0 || Date.now() - last < ms) && Date.now() < until) await new Promise((r) => setTimeout(r, 30));
    },
    keep: (file) => writeFileSync(file, JSON.stringify(kept)),
    stop: () => server.close(),
  };
}
